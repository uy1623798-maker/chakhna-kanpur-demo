import {writeFileSync} from 'node:fs'
let sql=`-- Standalone pilot only. Run once in a staging database as the migration owner.
BEGIN;
CREATE SCHEMA resto;
REVOKE ALL ON SCHEMA resto FROM PUBLIC;
CREATE ROLE resto_runtime NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA resto TO resto_runtime;
SET LOCAL search_path=resto,pg_catalog;
CREATE TABLE restaurants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 name text NOT NULL CHECK (btrim(name)<>''), active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE outlets (
 restaurant_id uuid NOT NULL REFERENCES restaurants(id), id uuid NOT NULL DEFAULT gen_random_uuid(),
 code text NOT NULL CHECK(code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), name text NOT NULL CHECK(btrim(name)<>''),
 address text NOT NULL DEFAULT '', timezone text NOT NULL DEFAULT 'Asia/Kolkata',
 active boolean NOT NULL DEFAULT true, PRIMARY KEY(restaurant_id,id), UNIQUE(restaurant_id,code)
);
-- Principal IDs come from a verified staff identity provider, never a customer cookie.
CREATE TABLE memberships (
 restaurant_id uuid NOT NULL REFERENCES restaurants(id), principal_id uuid NOT NULL,
 outlet_id uuid, role text NOT NULL CHECK(role IN ('owner','manager','cashier','kitchen')),
 CHECK ((role='owner')=(outlet_id IS NULL)),
 FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
 UNIQUE NULLS NOT DISTINCT (restaurant_id,principal_id,outlet_id)
);
`
const tables=new Map()
function table(name,scope,fields,refs={},unique=[],roles='manager'){
 const branch=scope==='branch',key=branch?'restaurant_id,outlet_id':'restaurant_id'
 const cols=['restaurant_id uuid NOT NULL REFERENCES restaurants(id)']
 if(branch)cols.push('outlet_id uuid NOT NULL','FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id)')
 cols.push('id uuid NOT NULL DEFAULT gen_random_uuid()', 'created_at timestamptz NOT NULL DEFAULT now()',fields,'PRIMARY KEY ('+key+',id)')
 for(const [field,target] of Object.entries(refs)){
  const [n,opt]=target.split('?')
  if(!tables.has(n))throw Error(n)
  const k=tables.get(n).key
  cols.push(field+' uuid'+(opt===undefined?' NOT NULL':''),'FOREIGN KEY ('+k+','+field+') REFERENCES '+n+'('+k+',id)')
 }
 for(const u of unique)cols.push('UNIQUE ('+key+','+u+')')
 sql+='CREATE TABLE '+name+' (\n  '+cols.join(',\n  ')+'\n);\n'
 tables.set(name,{key,roles,branch})
}
const shared='shared',branch='branch',sales='manager cashier',ops='manager cashier kitchen'
table('customers',shared,"number bigint NOT NULL, name text NOT NULL, phone text, dob date, marketing_consent boolean NOT NULL DEFAULT false, website_user_id uuid",{},['number','website_user_id'],sales)
table('categories',shared,'name text NOT NULL',{},['name'])
table('products',shared,'name text NOT NULL, diet text, active boolean NOT NULL DEFAULT true',{category_id:'categories'},['category_id,name'])
table('variants',shared,'sku text NOT NULL, label text NOT NULL',{product_id:'products'},['sku'])
table('ingredients',shared,'name text NOT NULL, unit text NOT NULL',{},['name,unit'])
table('recipes',shared,'qty numeric(16,5) NOT NULL CHECK(qty>0)',{variant_id:'variants',ingredient_id:'ingredients'},['variant_id,ingredient_id'])
table('offers',shared,'code text NOT NULL, discount_paise bigint NOT NULL CHECK(discount_paise>=0), expires_at timestamptz',{},['code'])
table('staff',branch,'name text NOT NULL, principal_id uuid, active boolean NOT NULL DEFAULT true',{},['principal_id'])
table('attendance',branch,'clock_in timestamptz NOT NULL, clock_out timestamptz CHECK(clock_out>=clock_in)',{staff_id:'staff'})
table('menu_prices',branch,'price_paise bigint NOT NULL CHECK(price_paise>=0), available boolean NOT NULL DEFAULT true',{variant_id:'variants'},['variant_id'])
table('inventory',branch,'qty numeric(16,5) NOT NULL CHECK(qty>=0), minimum numeric(16,5) NOT NULL DEFAULT 0, unit_cost_paise numeric(16,4) NOT NULL CHECK(unit_cost_paise>=0)',{ingredient_id:'ingredients'},['ingredient_id'],ops)
table('suppliers',branch,'name text NOT NULL, phone text')
table('purchases',branch,'invoice text NOT NULL, total_paise bigint NOT NULL CHECK(total_paise>=0)',{supplier_id:'suppliers'},['supplier_id,invoice'])
table('purchase_items',branch,'qty numeric(16,5) NOT NULL CHECK(qty>0), amount_paise bigint NOT NULL CHECK(amount_paise>=0)',{purchase_id:'purchases',inventory_id:'inventory'})
table('supplier_payments',branch,'amount_paise bigint NOT NULL CHECK(amount_paise>0), method text NOT NULL',{purchase_id:'purchases'})
table('expenses',branch,'category text NOT NULL, amount_paise bigint NOT NULL CHECK(amount_paise>0), note text',{staff_id:'staff?'})
table('orders',branch,`number bigint NOT NULL, channel text NOT NULL CHECK(channel IN ('online','counter','phone')),
 status text NOT NULL CHECK(status IN ('received','accepted','preparing','ready','out_for_delivery','completed','declined','cancelled','refunded')),
 total_paise bigint NOT NULL CHECK(total_paise>=0), delivery_address text, legacy_id text`,{customer_id:'customers?',staff_id:'staff?',offer_id:'offers?'},['number','channel,legacy_id'],ops)
table('order_items',branch,'qty integer NOT NULL CHECK(qty>0), dish_name text NOT NULL, unit_price_paise bigint NOT NULL CHECK(unit_price_paise>=0), cost_paise bigint, notes text',{order_id:'orders',variant_id:'variants'},[],sales)
table('payments',branch,"amount_paise bigint NOT NULL, tip_paise bigint NOT NULL DEFAULT 0, method text NOT NULL, request_id uuid NOT NULL",{order_id:'orders'},['request_id'],sales)
table('kitchen_tickets',branch,"ticket_no bigint NOT NULL, instructions text, stock_posted_at timestamptz",{order_id:'orders'},['ticket_no','order_id'],ops)
table('order_status_history',branch,'status text NOT NULL, actor_id uuid',{order_id:'orders'},[],ops)
table('stock_movements',branch,'qty_delta numeric(16,5) NOT NULL CHECK(qty_delta<>0), reason text NOT NULL, event_key text NOT NULL',{inventory_id:'inventory',ticket_id:'kitchen_tickets?',purchase_item_id:'purchase_items?'},['inventory_id,event_key'],ops)
table('loyalty_transactions',branch,'points integer NOT NULL CHECK(points<>0)',{customer_id:'customers',order_id:'orders?'},[],sales)
table('kitchen_desks',branch,'seen_at timestamptz NOT NULL, device text NOT NULL',{},['device'],ops)
table('daily_closes',branch,'business_date date NOT NULL, cash_paise bigint NOT NULL',{},['business_date'])
table('audit_logs',branch,'principal_id uuid NOT NULL, action text NOT NULL, entity_id uuid',{},[],ops)
sql+=`
CREATE INDEX orders_time ON orders(restaurant_id,outlet_id,created_at DESC);
CREATE INDEX orders_queue ON orders(restaurant_id,outlet_id,status,created_at);
CREATE INDEX orders_customer ON orders(restaurant_id,customer_id,created_at DESC);
CREATE INDEX customer_mobile ON customers(restaurant_id,phone);
CREATE INDEX items_order ON order_items(restaurant_id,outlet_id,order_id);
CREATE INDEX payments_order ON payments(restaurant_id,outlet_id,order_id);
CREATE INDEX timeline ON order_status_history(restaurant_id,outlet_id,order_id,created_at);
CREATE INDEX stock_history ON stock_movements(restaurant_id,outlet_id,inventory_id,created_at);
CREATE INDEX membership_actor ON memberships(principal_id,restaurant_id);
REVOKE ALL ON ALL TABLES IN SCHEMA resto FROM PUBLIC;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_memberships ON memberships FOR SELECT TO resto_runtime
 USING(principal_id=nullif(current_setting('resto.actor',true),'')::uuid);
GRANT SELECT ON memberships,restaurants,outlets TO resto_runtime;
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible ON restaurants FOR SELECT TO resto_runtime USING(active AND EXISTS
 (SELECT 1 FROM memberships m WHERE m.restaurant_id=restaurants.id));
ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
CREATE POLICY visible ON outlets FOR SELECT TO resto_runtime USING(active AND EXISTS
 (SELECT 1 FROM restaurants r WHERE r.id=outlets.restaurant_id) AND EXISTS
 (SELECT 1 FROM memberships m WHERE m.restaurant_id=outlets.restaurant_id AND (m.outlet_id IS NULL OR m.outlet_id=outlets.id)));
`
for(const [n,{branch,roles}] of tables){
 const scopeCheck=`EXISTS (SELECT 1 FROM ${branch?'outlets':'restaurants'} v WHERE ${branch?'v.restaurant_id='+n+'.restaurant_id AND v.id='+n+'.outlet_id':'v.id='+n+'.restaurant_id'})`

 const readers=['customers','payments','loyalty_transactions'].includes(n)?sales:
  ['products','variants','categories','recipes','ingredients','menu_prices','offers','inventory','orders','order_items','kitchen_tickets','order_status_history','kitchen_desks'].includes(n)?ops:'manager'
 function member(list){
  return "EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id="+n+".restaurant_id AND (m.role='owner' OR (m.role IN ("+list.split(' ').map(r=>"'"+r+"'").join(',')+") AND "+(branch?"m.outlet_id="+n+".outlet_id":"EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)") + ")))"
 }
 const access=scopeCheck+' AND '+member(readers)
 const writable=scopeCheck+' AND '+(branch||n==='customers'?member(roles):"EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id="+n+".restaurant_id AND m.role='owner')")
 const append=['audit_logs','stock_movements','order_status_history','loyalty_transactions'].includes(n)
 sql+='ALTER TABLE '+n+' ENABLE ROW LEVEL SECURITY;\nGRANT SELECT,INSERT'+(append?'':',UPDATE')+' ON '+n+' TO resto_runtime;\n'
 sql+='CREATE POLICY visible ON '+n+' FOR SELECT TO resto_runtime USING ('+access+');\n'
 sql+='CREATE POLICY add_row ON '+n+' FOR INSERT TO resto_runtime WITH CHECK ('+writable+');\n'
 if(!append)sql+='CREATE POLICY edit_row ON '+n+' FOR UPDATE TO resto_runtime USING ('+writable+') WITH CHECK ('+writable+');\n'
}
writeFileSync(new URL('schema.sql',import.meta.url),sql+'COMMIT;\n')
