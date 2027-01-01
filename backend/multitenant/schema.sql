-- Standalone pilot only. Run once in a staging database as the migration owner.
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
CREATE TABLE customers (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  number bigint NOT NULL, name text NOT NULL, phone text, dob date, marketing_consent boolean NOT NULL DEFAULT false, website_user_id uuid,
  PRIMARY KEY (restaurant_id,id),
  UNIQUE (restaurant_id,number),
  UNIQUE (restaurant_id,website_user_id)
);
CREATE TABLE categories (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  PRIMARY KEY (restaurant_id,id),
  UNIQUE (restaurant_id,name)
);
CREATE TABLE products (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL, diet text, active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (restaurant_id,id),
  category_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,category_id) REFERENCES categories(restaurant_id,id),
  UNIQUE (restaurant_id,category_id,name)
);
CREATE TABLE variants (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sku text NOT NULL, label text NOT NULL,
  PRIMARY KEY (restaurant_id,id),
  product_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,product_id) REFERENCES products(restaurant_id,id),
  UNIQUE (restaurant_id,sku)
);
CREATE TABLE ingredients (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL, unit text NOT NULL,
  PRIMARY KEY (restaurant_id,id),
  UNIQUE (restaurant_id,name,unit)
);
CREATE TABLE recipes (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  qty numeric(16,5) NOT NULL CHECK(qty>0),
  PRIMARY KEY (restaurant_id,id),
  variant_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,variant_id) REFERENCES variants(restaurant_id,id),
  ingredient_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,ingredient_id) REFERENCES ingredients(restaurant_id,id),
  UNIQUE (restaurant_id,variant_id,ingredient_id)
);
CREATE TABLE offers (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  code text NOT NULL, discount_paise bigint NOT NULL CHECK(discount_paise>=0), expires_at timestamptz,
  PRIMARY KEY (restaurant_id,id),
  UNIQUE (restaurant_id,code)
);
CREATE TABLE staff (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL, principal_id uuid, active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,principal_id)
);
CREATE TABLE attendance (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  clock_in timestamptz NOT NULL, clock_out timestamptz CHECK(clock_out>=clock_in),
  PRIMARY KEY (restaurant_id,outlet_id,id),
  staff_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,staff_id) REFERENCES staff(restaurant_id,outlet_id,id)
);
CREATE TABLE menu_prices (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  price_paise bigint NOT NULL CHECK(price_paise>=0), available boolean NOT NULL DEFAULT true,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  variant_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,variant_id) REFERENCES variants(restaurant_id,id),
  UNIQUE (restaurant_id,outlet_id,variant_id)
);
CREATE TABLE inventory (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  qty numeric(16,5) NOT NULL CHECK(qty>=0), minimum numeric(16,5) NOT NULL DEFAULT 0, unit_cost_paise numeric(16,4) NOT NULL CHECK(unit_cost_paise>=0),
  PRIMARY KEY (restaurant_id,outlet_id,id),
  ingredient_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,ingredient_id) REFERENCES ingredients(restaurant_id,id),
  UNIQUE (restaurant_id,outlet_id,ingredient_id)
);
CREATE TABLE suppliers (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL, phone text,
  PRIMARY KEY (restaurant_id,outlet_id,id)
);
CREATE TABLE purchases (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  invoice text NOT NULL, total_paise bigint NOT NULL CHECK(total_paise>=0),
  PRIMARY KEY (restaurant_id,outlet_id,id),
  supplier_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,supplier_id) REFERENCES suppliers(restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,supplier_id,invoice)
);
CREATE TABLE purchase_items (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  qty numeric(16,5) NOT NULL CHECK(qty>0), amount_paise bigint NOT NULL CHECK(amount_paise>=0),
  PRIMARY KEY (restaurant_id,outlet_id,id),
  purchase_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,purchase_id) REFERENCES purchases(restaurant_id,outlet_id,id),
  inventory_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,inventory_id) REFERENCES inventory(restaurant_id,outlet_id,id)
);
CREATE TABLE supplier_payments (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  amount_paise bigint NOT NULL CHECK(amount_paise>0), method text NOT NULL,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  purchase_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,purchase_id) REFERENCES purchases(restaurant_id,outlet_id,id)
);
CREATE TABLE expenses (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL, amount_paise bigint NOT NULL CHECK(amount_paise>0), note text,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  staff_id uuid,
  FOREIGN KEY (restaurant_id,outlet_id,staff_id) REFERENCES staff(restaurant_id,outlet_id,id)
);
CREATE TABLE orders (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  number bigint NOT NULL, channel text NOT NULL CHECK(channel IN ('online','counter','phone')),
 status text NOT NULL CHECK(status IN ('received','accepted','preparing','ready','out_for_delivery','completed','declined','cancelled','refunded')),
 total_paise bigint NOT NULL CHECK(total_paise>=0), delivery_address text, legacy_id text,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  customer_id uuid,
  FOREIGN KEY (restaurant_id,customer_id) REFERENCES customers(restaurant_id,id),
  staff_id uuid,
  FOREIGN KEY (restaurant_id,outlet_id,staff_id) REFERENCES staff(restaurant_id,outlet_id,id),
  offer_id uuid,
  FOREIGN KEY (restaurant_id,offer_id) REFERENCES offers(restaurant_id,id),
  UNIQUE (restaurant_id,outlet_id,number),
  UNIQUE (restaurant_id,outlet_id,channel,legacy_id)
);
CREATE TABLE order_items (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  qty integer NOT NULL CHECK(qty>0), dish_name text NOT NULL, unit_price_paise bigint NOT NULL CHECK(unit_price_paise>=0), cost_paise bigint, notes text,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  order_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,order_id) REFERENCES orders(restaurant_id,outlet_id,id),
  variant_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,variant_id) REFERENCES variants(restaurant_id,id)
);
CREATE TABLE payments (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  amount_paise bigint NOT NULL, tip_paise bigint NOT NULL DEFAULT 0, method text NOT NULL, request_id uuid NOT NULL,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  order_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,order_id) REFERENCES orders(restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,request_id)
);
CREATE TABLE kitchen_tickets (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  ticket_no bigint NOT NULL, instructions text, stock_posted_at timestamptz,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  order_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,order_id) REFERENCES orders(restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,ticket_no),
  UNIQUE (restaurant_id,outlet_id,order_id)
);
CREATE TABLE order_status_history (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL, actor_id uuid,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  order_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,order_id) REFERENCES orders(restaurant_id,outlet_id,id)
);
CREATE TABLE stock_movements (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  qty_delta numeric(16,5) NOT NULL CHECK(qty_delta<>0), reason text NOT NULL, event_key text NOT NULL,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  inventory_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id,inventory_id) REFERENCES inventory(restaurant_id,outlet_id,id),
  ticket_id uuid,
  FOREIGN KEY (restaurant_id,outlet_id,ticket_id) REFERENCES kitchen_tickets(restaurant_id,outlet_id,id),
  purchase_item_id uuid,
  FOREIGN KEY (restaurant_id,outlet_id,purchase_item_id) REFERENCES purchase_items(restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,inventory_id,event_key)
);
CREATE TABLE loyalty_transactions (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  points integer NOT NULL CHECK(points<>0),
  PRIMARY KEY (restaurant_id,outlet_id,id),
  customer_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,customer_id) REFERENCES customers(restaurant_id,id),
  order_id uuid,
  FOREIGN KEY (restaurant_id,outlet_id,order_id) REFERENCES orders(restaurant_id,outlet_id,id)
);
CREATE TABLE kitchen_desks (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  seen_at timestamptz NOT NULL, device text NOT NULL,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,device)
);
CREATE TABLE daily_closes (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  business_date date NOT NULL, cash_paise bigint NOT NULL,
  PRIMARY KEY (restaurant_id,outlet_id,id),
  UNIQUE (restaurant_id,outlet_id,business_date)
);
CREATE TABLE audit_logs (
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  outlet_id uuid NOT NULL,
  FOREIGN KEY (restaurant_id,outlet_id) REFERENCES outlets(restaurant_id,id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  principal_id uuid NOT NULL, action text NOT NULL, entity_id uuid,
  PRIMARY KEY (restaurant_id,outlet_id,id)
);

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
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON customers TO resto_runtime;
CREATE POLICY visible ON customers FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=customers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=customers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON customers FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=customers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=customers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY edit_row ON customers FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=customers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=customers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id))))) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=customers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=customers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON categories TO resto_runtime;
CREATE POLICY visible ON categories FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=categories.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=categories.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON categories FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=categories.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=categories.restaurant_id AND m.role='owner'));
CREATE POLICY edit_row ON categories FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=categories.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=categories.restaurant_id AND m.role='owner')) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=categories.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=categories.restaurant_id AND m.role='owner'));
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON products TO resto_runtime;
CREATE POLICY visible ON products FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=products.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=products.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON products FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=products.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=products.restaurant_id AND m.role='owner'));
CREATE POLICY edit_row ON products FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=products.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=products.restaurant_id AND m.role='owner')) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=products.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=products.restaurant_id AND m.role='owner'));
ALTER TABLE variants ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON variants TO resto_runtime;
CREATE POLICY visible ON variants FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=variants.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=variants.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON variants FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=variants.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=variants.restaurant_id AND m.role='owner'));
CREATE POLICY edit_row ON variants FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=variants.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=variants.restaurant_id AND m.role='owner')) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=variants.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=variants.restaurant_id AND m.role='owner'));
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON ingredients TO resto_runtime;
CREATE POLICY visible ON ingredients FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=ingredients.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=ingredients.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON ingredients FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=ingredients.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=ingredients.restaurant_id AND m.role='owner'));
CREATE POLICY edit_row ON ingredients FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=ingredients.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=ingredients.restaurant_id AND m.role='owner')) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=ingredients.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=ingredients.restaurant_id AND m.role='owner'));
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON recipes TO resto_runtime;
CREATE POLICY visible ON recipes FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=recipes.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=recipes.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON recipes FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=recipes.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=recipes.restaurant_id AND m.role='owner'));
CREATE POLICY edit_row ON recipes FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=recipes.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=recipes.restaurant_id AND m.role='owner')) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=recipes.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=recipes.restaurant_id AND m.role='owner'));
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON offers TO resto_runtime;
CREATE POLICY visible ON offers FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=offers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=offers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND EXISTS (SELECT 1 FROM outlets o WHERE o.restaurant_id=m.restaurant_id AND o.id=m.outlet_id)))));
CREATE POLICY add_row ON offers FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=offers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=offers.restaurant_id AND m.role='owner'));
CREATE POLICY edit_row ON offers FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=offers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=offers.restaurant_id AND m.role='owner')) WITH CHECK (EXISTS (SELECT 1 FROM restaurants v WHERE v.id=offers.restaurant_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=offers.restaurant_id AND m.role='owner'));
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON staff TO resto_runtime;
CREATE POLICY visible ON staff FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=staff.restaurant_id AND v.id=staff.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=staff.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=staff.outlet_id))));
CREATE POLICY add_row ON staff FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=staff.restaurant_id AND v.id=staff.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=staff.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=staff.outlet_id))));
CREATE POLICY edit_row ON staff FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=staff.restaurant_id AND v.id=staff.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=staff.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=staff.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=staff.restaurant_id AND v.id=staff.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=staff.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=staff.outlet_id))));
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON attendance TO resto_runtime;
CREATE POLICY visible ON attendance FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=attendance.restaurant_id AND v.id=attendance.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=attendance.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=attendance.outlet_id))));
CREATE POLICY add_row ON attendance FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=attendance.restaurant_id AND v.id=attendance.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=attendance.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=attendance.outlet_id))));
CREATE POLICY edit_row ON attendance FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=attendance.restaurant_id AND v.id=attendance.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=attendance.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=attendance.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=attendance.restaurant_id AND v.id=attendance.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=attendance.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=attendance.outlet_id))));
ALTER TABLE menu_prices ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON menu_prices TO resto_runtime;
CREATE POLICY visible ON menu_prices FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=menu_prices.restaurant_id AND v.id=menu_prices.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=menu_prices.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=menu_prices.outlet_id))));
CREATE POLICY add_row ON menu_prices FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=menu_prices.restaurant_id AND v.id=menu_prices.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=menu_prices.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=menu_prices.outlet_id))));
CREATE POLICY edit_row ON menu_prices FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=menu_prices.restaurant_id AND v.id=menu_prices.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=menu_prices.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=menu_prices.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=menu_prices.restaurant_id AND v.id=menu_prices.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=menu_prices.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=menu_prices.outlet_id))));
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON inventory TO resto_runtime;
CREATE POLICY visible ON inventory FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=inventory.restaurant_id AND v.id=inventory.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=inventory.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=inventory.outlet_id))));
CREATE POLICY add_row ON inventory FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=inventory.restaurant_id AND v.id=inventory.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=inventory.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=inventory.outlet_id))));
CREATE POLICY edit_row ON inventory FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=inventory.restaurant_id AND v.id=inventory.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=inventory.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=inventory.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=inventory.restaurant_id AND v.id=inventory.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=inventory.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=inventory.outlet_id))));
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON suppliers TO resto_runtime;
CREATE POLICY visible ON suppliers FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=suppliers.restaurant_id AND v.id=suppliers.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=suppliers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=suppliers.outlet_id))));
CREATE POLICY add_row ON suppliers FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=suppliers.restaurant_id AND v.id=suppliers.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=suppliers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=suppliers.outlet_id))));
CREATE POLICY edit_row ON suppliers FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=suppliers.restaurant_id AND v.id=suppliers.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=suppliers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=suppliers.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=suppliers.restaurant_id AND v.id=suppliers.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=suppliers.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=suppliers.outlet_id))));
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON purchases TO resto_runtime;
CREATE POLICY visible ON purchases FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchases.restaurant_id AND v.id=purchases.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchases.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchases.outlet_id))));
CREATE POLICY add_row ON purchases FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchases.restaurant_id AND v.id=purchases.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchases.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchases.outlet_id))));
CREATE POLICY edit_row ON purchases FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchases.restaurant_id AND v.id=purchases.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchases.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchases.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchases.restaurant_id AND v.id=purchases.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchases.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchases.outlet_id))));
ALTER TABLE purchase_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON purchase_items TO resto_runtime;
CREATE POLICY visible ON purchase_items FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchase_items.restaurant_id AND v.id=purchase_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchase_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchase_items.outlet_id))));
CREATE POLICY add_row ON purchase_items FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchase_items.restaurant_id AND v.id=purchase_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchase_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchase_items.outlet_id))));
CREATE POLICY edit_row ON purchase_items FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchase_items.restaurant_id AND v.id=purchase_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchase_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchase_items.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=purchase_items.restaurant_id AND v.id=purchase_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=purchase_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=purchase_items.outlet_id))));
ALTER TABLE supplier_payments ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON supplier_payments TO resto_runtime;
CREATE POLICY visible ON supplier_payments FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=supplier_payments.restaurant_id AND v.id=supplier_payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=supplier_payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=supplier_payments.outlet_id))));
CREATE POLICY add_row ON supplier_payments FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=supplier_payments.restaurant_id AND v.id=supplier_payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=supplier_payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=supplier_payments.outlet_id))));
CREATE POLICY edit_row ON supplier_payments FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=supplier_payments.restaurant_id AND v.id=supplier_payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=supplier_payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=supplier_payments.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=supplier_payments.restaurant_id AND v.id=supplier_payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=supplier_payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=supplier_payments.outlet_id))));
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON expenses TO resto_runtime;
CREATE POLICY visible ON expenses FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=expenses.restaurant_id AND v.id=expenses.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=expenses.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=expenses.outlet_id))));
CREATE POLICY add_row ON expenses FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=expenses.restaurant_id AND v.id=expenses.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=expenses.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=expenses.outlet_id))));
CREATE POLICY edit_row ON expenses FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=expenses.restaurant_id AND v.id=expenses.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=expenses.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=expenses.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=expenses.restaurant_id AND v.id=expenses.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=expenses.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=expenses.outlet_id))));
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON orders TO resto_runtime;
CREATE POLICY visible ON orders FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=orders.restaurant_id AND v.id=orders.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=orders.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=orders.outlet_id))));
CREATE POLICY add_row ON orders FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=orders.restaurant_id AND v.id=orders.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=orders.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=orders.outlet_id))));
CREATE POLICY edit_row ON orders FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=orders.restaurant_id AND v.id=orders.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=orders.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=orders.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=orders.restaurant_id AND v.id=orders.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=orders.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=orders.outlet_id))));
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON order_items TO resto_runtime;
CREATE POLICY visible ON order_items FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=order_items.restaurant_id AND v.id=order_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=order_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=order_items.outlet_id))));
CREATE POLICY add_row ON order_items FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=order_items.restaurant_id AND v.id=order_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=order_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=order_items.outlet_id))));
CREATE POLICY edit_row ON order_items FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=order_items.restaurant_id AND v.id=order_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=order_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=order_items.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=order_items.restaurant_id AND v.id=order_items.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=order_items.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=order_items.outlet_id))));
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON payments TO resto_runtime;
CREATE POLICY visible ON payments FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=payments.restaurant_id AND v.id=payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=payments.outlet_id))));
CREATE POLICY add_row ON payments FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=payments.restaurant_id AND v.id=payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=payments.outlet_id))));
CREATE POLICY edit_row ON payments FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=payments.restaurant_id AND v.id=payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=payments.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=payments.restaurant_id AND v.id=payments.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=payments.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=payments.outlet_id))));
ALTER TABLE kitchen_tickets ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON kitchen_tickets TO resto_runtime;
CREATE POLICY visible ON kitchen_tickets FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_tickets.restaurant_id AND v.id=kitchen_tickets.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_tickets.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_tickets.outlet_id))));
CREATE POLICY add_row ON kitchen_tickets FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_tickets.restaurant_id AND v.id=kitchen_tickets.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_tickets.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_tickets.outlet_id))));
CREATE POLICY edit_row ON kitchen_tickets FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_tickets.restaurant_id AND v.id=kitchen_tickets.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_tickets.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_tickets.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_tickets.restaurant_id AND v.id=kitchen_tickets.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_tickets.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_tickets.outlet_id))));
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON order_status_history TO resto_runtime;
CREATE POLICY visible ON order_status_history FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=order_status_history.restaurant_id AND v.id=order_status_history.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=order_status_history.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=order_status_history.outlet_id))));
CREATE POLICY add_row ON order_status_history FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=order_status_history.restaurant_id AND v.id=order_status_history.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=order_status_history.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=order_status_history.outlet_id))));
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON stock_movements TO resto_runtime;
CREATE POLICY visible ON stock_movements FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=stock_movements.restaurant_id AND v.id=stock_movements.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=stock_movements.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=stock_movements.outlet_id))));
CREATE POLICY add_row ON stock_movements FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=stock_movements.restaurant_id AND v.id=stock_movements.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=stock_movements.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=stock_movements.outlet_id))));
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON loyalty_transactions TO resto_runtime;
CREATE POLICY visible ON loyalty_transactions FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=loyalty_transactions.restaurant_id AND v.id=loyalty_transactions.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=loyalty_transactions.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=loyalty_transactions.outlet_id))));
CREATE POLICY add_row ON loyalty_transactions FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=loyalty_transactions.restaurant_id AND v.id=loyalty_transactions.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=loyalty_transactions.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier') AND m.outlet_id=loyalty_transactions.outlet_id))));
ALTER TABLE kitchen_desks ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON kitchen_desks TO resto_runtime;
CREATE POLICY visible ON kitchen_desks FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_desks.restaurant_id AND v.id=kitchen_desks.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_desks.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_desks.outlet_id))));
CREATE POLICY add_row ON kitchen_desks FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_desks.restaurant_id AND v.id=kitchen_desks.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_desks.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_desks.outlet_id))));
CREATE POLICY edit_row ON kitchen_desks FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_desks.restaurant_id AND v.id=kitchen_desks.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_desks.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_desks.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=kitchen_desks.restaurant_id AND v.id=kitchen_desks.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=kitchen_desks.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=kitchen_desks.outlet_id))));
ALTER TABLE daily_closes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON daily_closes TO resto_runtime;
CREATE POLICY visible ON daily_closes FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=daily_closes.restaurant_id AND v.id=daily_closes.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=daily_closes.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=daily_closes.outlet_id))));
CREATE POLICY add_row ON daily_closes FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=daily_closes.restaurant_id AND v.id=daily_closes.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=daily_closes.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=daily_closes.outlet_id))));
CREATE POLICY edit_row ON daily_closes FOR UPDATE TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=daily_closes.restaurant_id AND v.id=daily_closes.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=daily_closes.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=daily_closes.outlet_id)))) WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=daily_closes.restaurant_id AND v.id=daily_closes.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=daily_closes.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=daily_closes.outlet_id))));
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON audit_logs TO resto_runtime;
CREATE POLICY visible ON audit_logs FOR SELECT TO resto_runtime USING (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=audit_logs.restaurant_id AND v.id=audit_logs.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=audit_logs.restaurant_id AND (m.role='owner' OR (m.role IN ('manager') AND m.outlet_id=audit_logs.outlet_id))));
CREATE POLICY add_row ON audit_logs FOR INSERT TO resto_runtime WITH CHECK (EXISTS (SELECT 1 FROM outlets v WHERE v.restaurant_id=audit_logs.restaurant_id AND v.id=audit_logs.outlet_id) AND EXISTS (SELECT 1 FROM memberships m WHERE m.restaurant_id=audit_logs.restaurant_id AND (m.role='owner' OR (m.role IN ('manager','cashier','kitchen') AND m.outlet_id=audit_logs.outlet_id))));
COMMIT;
