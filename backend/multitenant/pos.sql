-- The website is a single storefront. Bind it once by immutable outlet ID.
CREATE TABLE resto.storefront (
 id int PRIMARY KEY CHECK(id=1), restaurant_id uuid NOT NULL,outlet_id uuid NOT NULL,
 FOREIGN KEY(restaurant_id,outlet_id) REFERENCES resto.outlets(restaurant_id,id)
);
INSERT INTO resto.storefront
 SELECT 1,r.id,o.id FROM resto.restaurants r JOIN resto.outlets o ON o.restaurant_id=r.id
 WHERE r.slug='chakhna' AND o.code='kalyanpur';
DO $$ BEGIN IF NOT EXISTS(SELECT FROM resto.storefront) THEN RAISE EXCEPTION 'Missing storefront'; END IF; END $$;

CREATE TABLE resto.pos_branches (
 restaurant_id uuid NOT NULL,outlet_id uuid NOT NULL,version integer NOT NULL,
 settings jsonb NOT NULL, PRIMARY KEY(restaurant_id,outlet_id),
 FOREIGN KEY(restaurant_id,outlet_id) REFERENCES resto.outlets(restaurant_id,id)
);
-- Preserve original array positions used by recipes, payments and historical bills.
CREATE TABLE resto.pos_records (
 restaurant_id uuid NOT NULL,outlet_id uuid NOT NULL,module text NOT NULL,
 position integer NOT NULL,payload jsonb NOT NULL,
 PRIMARY KEY(restaurant_id,outlet_id,module,position),
 FOREIGN KEY(restaurant_id,outlet_id) REFERENCES resto.pos_branches
);
REVOKE ALL ON resto.storefront,resto.pos_branches,resto.pos_records FROM PUBLIC,anon,authenticated;
ALTER TABLE resto.pos_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE resto.pos_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY branch_owner ON resto.pos_branches TO resto_runtime USING (
 EXISTS(SELECT FROM resto.memberships m JOIN resto.outlets o ON o.restaurant_id=m.restaurant_id
 WHERE m.role='owner' AND o.active AND o.restaurant_id=pos_branches.restaurant_id AND o.id=pos_branches.outlet_id));
CREATE POLICY module_owner ON resto.pos_records TO resto_runtime USING (
 EXISTS(SELECT FROM resto.pos_branches b WHERE b.restaurant_id=pos_records.restaurant_id AND b.outlet_id=pos_records.outlet_id));
GRANT SELECT,INSERT,UPDATE ON resto.pos_branches TO resto_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON resto.pos_records TO resto_runtime;

CREATE FUNCTION resto.save_pos(r uuid,b uuid,expected integer,doc jsonb)
RETURNS integer LANGUAGE plpgsql SET search_path=pg_catalog,resto AS $$
DECLARE v integer; config jsonb;
BEGIN
 SELECT jsonb_object_agg(key,CASE WHEN jsonb_typeof(value)='array' THEN '[]'::jsonb ELSE value END)
 INTO config FROM jsonb_each(doc - ARRAY['version','restaurantName','outlet_id','name','storefront']);
 IF expected=0 THEN
  INSERT INTO pos_branches VALUES(r,b,1,coalesce(config,'{}')) ON CONFLICT DO NOTHING RETURNING version INTO v;
 ELSE
  UPDATE pos_branches SET settings=coalesce(config,'{}'),version=version+1
   WHERE restaurant_id=r AND outlet_id=b AND version=expected RETURNING version INTO v;
 END IF;
 IF v IS NULL THEN RETURN NULL; END IF;
 DELETE FROM pos_records WHERE restaurant_id=r AND outlet_id=b AND
 position>CASE WHEN jsonb_typeof(doc->module)='array' THEN jsonb_array_length(doc->module) ELSE 0 END;
 INSERT INTO pos_records
 SELECT r,b,k.key,e.ordinality,e.item FROM jsonb_each(doc) k
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(k.value)='array' THEN k.value ELSE '[]' END)
 WITH ORDINALITY AS e(item,ordinality)
 ON CONFLICT(restaurant_id,outlet_id,module,position) DO UPDATE SET payload=excluded.payload
 WHERE pos_records.payload IS DISTINCT FROM excluded.payload;
 RETURN v;
END $$;
CREATE FUNCTION resto.read_pos(r uuid,b uuid,known integer)
RETURNS TABLE(version integer,body jsonb) LANGUAGE sql STABLE SET search_path=pg_catalog,resto AS $$
 SELECT p.version,CASE WHEN p.version=known THEN NULL ELSE p.settings || coalesce((
  SELECT jsonb_object_agg(module,items) FROM (
    SELECT module,jsonb_agg(payload ORDER BY position) items FROM pos_records
    WHERE restaurant_id=r AND outlet_id=b GROUP BY module
  ) grouped
 ),'{}') END FROM pos_branches p WHERE p.restaurant_id=r AND p.outlet_id=b
$$;
REVOKE ALL ON FUNCTION resto.read_pos(uuid,uuid,integer),resto.save_pos(uuid,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION resto.read_pos(uuid,uuid,integer),resto.save_pos(uuid,uuid,integer,jsonb) TO resto_runtime;

-- Mirror legacy writes including website stock changes in the same transaction.
CREATE FUNCTION resto.sync_storefront() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,resto AS $$
DECLARE s storefront;
BEGIN
 SELECT * INTO STRICT s FROM storefront WHERE id=NEW.id;
 IF save_pos(s.restaurant_id,s.outlet_id,NEW.version-1,NEW.body) IS NULL THEN
  RAISE EXCEPTION 'Storefront version conflict';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION resto.sync_storefront() FROM PUBLIC,anon,authenticated;
LOCK TABLE public."PosOutlet" IN SHARE ROW EXCLUSIVE MODE;
SELECT resto.save_pos(s.restaurant_id,s.outlet_id,0,p.body) FROM resto.storefront s JOIN public."PosOutlet" p ON p.id=s.id;
UPDATE resto.pos_branches b SET version=p.version FROM resto.storefront s JOIN public."PosOutlet" p ON p.id=s.id
 WHERE b.restaurant_id=s.restaurant_id AND b.outlet_id=s.outlet_id;
CREATE TRIGGER mirror_storefront AFTER INSERT OR UPDATE ON public."PosOutlet"
 FOR EACH ROW WHEN (NEW.id=1) EXECUTE FUNCTION resto.sync_storefront();
