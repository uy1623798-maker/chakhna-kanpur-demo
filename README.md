# Chakhna Kanpur

This repository contains the customer website, POS, kitchen screens and Node.js API. Open the repository root in VS Code.

| Area | Source |
| --- | --- |
| Homepage and interactive storefront | index.html, script.js |
| Menu and checkout | menu.html, order.js, checkout.js |
| POS dashboard, orders and customers | pos-src/admin.jsx, pos-src/channels.jsx |
| Register, inventory, recipes and reports | pos-public/app.js, counter.js, recipes.js, reports.js |
| POS styling and login | pos-public/brand.css, style.css, login.html |
| API and inventory synchronization | backend/app.mjs, orders.mjs, pos.mjs, ticket-stock.mjs |
| PostgreSQL | backend/prisma/schema.prisma and migrations |

## Local development

Use Node.js 22.15 or newer in the 22.x series. From this folder run these commands in sequence.

    npm ci --include=dev --prefix backend
    npm ci --include=dev --prefix pos-src
    node pos-src/build.cjs
    node backend/build.mjs
    npm test --prefix backend

The build compiles the JSX, checks the menu and produces dist/pos alongside the website. Edit source files instead of generated admin.js, pickup.js and pos-icons.js. In VS Code, Ctrl+Shift+B runs both build steps. Terminal > Run Task also lists backend tests and the local server.

See [backend setup](backend/README.md) for environment configuration. Use a separate development database. Keep .env and all credentials outside Git. For local owner access, configure POS_HASH as the SHA-256 hex digest of a development access key and POS_SESSION_SECRET as a random 32-byte hex value. KITCHEN_HASH is for the separate kitchen desk.

After configuration, run npm start from backend. Visit http://localhost:3000/ for the website or http://localhost:3000/pos/login.html for staff sign-in. A static Live Server cannot handle the API routes.

## Deployment

Vercel builds both interfaces using vercel.json. Production uses Supabase PostgreSQL. Deploy database migrations separately on the intended project. GitHub Pages alone cannot run the Node API.
