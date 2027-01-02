# Multi-restaurant pilot

[Architecture and foreign key directory](design.pdf)

The production portal and branch POS use the resto schema alongside the original public storefront tables. The ER diagram describes the target design. See the live storage notes below. Run the following from backend to test in a disposable PGlite database.

    node multitenant/schema.mjs
    node --test multitenant/isolation.test.mjs

The first command regenerates schema.sql. Use a dedicated migration account to install it once in an empty staging environment. Do not expose this schema through anonymous Supabase access. Keep platform provisioning credentials outside the web client.

## Onboarding

Call onboard with a dedicated, checked-out pg client, after a trusted platform operator has verified the restaurant and its owner. The owner ID refers to a verified external staff identity. It is independent of public.Customer IDs. This helper creates memberships, not login credentials.

    const restaurant = await onboard(provisioningClient, {
      name: 'Example Kitchen', slug: 'example-kitchen',
      ownerId: verifiedOwnerId,
      outlets: [
        {code: 'main', name: 'Main branch'},
        {code: 'west', name: 'West branch'}
      ]
    })

The transaction rolls back on failure. Do not auto-claim an existing slug. Memberships for other roles require an outlet ID. Catalog and CRM are shared across a restaurant. Inventory, prices, payments, tickets and sales belong to an outlet. Monetary fields use paise. Unique order numbers are local to an outlet.

## Before production

1. Connect staff authentication. Derive the actor from a verified server session. Use a separate restricted server login with NOINHERIT and permission to SET ROLE resto_runtime. Use asStaff on one checked-out connection and parameterized SQL. Never trust a client-supplied actor ID. The actor setting is a server trust boundary. Never expose SQL access to end users. Test the actual Supabase role grants. Table owners and privileged connections can bypass RLS.
2. Restrict API operations by role and project only needed fields. The SQL policies separate tenant rows, not individual columns. For example, limit the kitchen response to ticket details, excluding delivery addresses and amounts. Restrict status transitions and stock writes to validated server transactions. Use a controlled provisioning role for membership changes.
3. Create an encrypted restore-tested backup. Extend existing public-only backups to include resto. Rehearse on a copy. Import Chakhna and its outlet, map array offsets to UUIDs, preserve historical prices and references. Map verified web identities separately per restaurant. Reconcile customer counts, cash, tips, refunds, stock movements and sales by channel and date.
4. Bind each website to its own restaurant and outlet. Implement Prisma models and scoped routes for web checkout, kitchen, POS and reports. Rehearse concurrent orders, idempotent stock posting and restores. Cut over only after reconciliation, with the old records retained for rollback.

### Local super admin
From backend run node multitenant/admin.mjs and open the private Open.html shortcut in the .restomaxim-local directory under your home directory. Keep this file private. Restarting the server rotates the login token. Data persists in the database subdirectory. Run node --test multitenant/admin.test.mjs for isolated tests.

Local sandbox only. Each new restaurant gets a placeholder principal without login access. Never promote sandbox records or expose this server publicly. Production requires verified platform and owner identities, a reviewed Supabase migration and POS integration.

### Production portal
/network.html uses the Node network endpoints in app.mjs and a dedicated resto schema in Supabase PostgreSQL. The owner read path uses asStaff and a membership filter. Super admins provision an owner per new restaurant and see the generated password once. No passwords are emailed. Keep the local bootstrap file private.

provision.mjs is a one-time fresh database installer. Set BOOTSTRAP_EMAIL before running it. Without --apply the transaction is rolled back. Never rerun against a populated schema. Chakhna legacy POS data and customer authentication remain independent.


### Live POS storage
Sign in as an owner at /network.html and choose Open POS. The branch URL selects an outlet. Every POS request checks the server session, owner membership, active restaurant and active outlet. The server determines whether the branch owns the existing web channel from resto.storefront. A super admin can manage branches without receiving owner POS data.

The branch version and settings live in resto.pos_branches. Each array entry (order, customer, product, inventory item, expense etc.) has its own resto.pos_records row keyed by restaurant, outlet, module and position. Preserve array positions for historical product and recipe references. Sales and reports are computed from these records. This compatibility layer does not populate the proposed normalized orders, order_items, customers or inventory tables.

The original website and legacy key remain bound to Kalyanpur only. Website accounts and online orders stay in the original public tables. Updates to public."PosOutlet" mirror into branch records in the same transaction via mirror_storefront. Other branches start without a website channel. Never route a second storefront into the same global web queries.

One-time migration after provision.mjs, from backend with DATABASE_URL configured, runs with node multitenant/migrate-pos.mjs. It rolls back by default. Pass --apply only on an unconverted installation. Run node multitenant/verify-pos.mjs with the local bootstrap credentials file path as its only argument to verify the deployed Chakhna owner routes. Do not commit that file.
