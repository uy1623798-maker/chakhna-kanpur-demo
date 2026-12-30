# Chakhna customer accounts

Use Node 22.15 or newer within the 22.x series. Run npm ci inside backend with dev dependencies for Prisma generation. Copy .env.example to .env and set Supabase project values. Use the session pooler for DIRECT_URL and the transaction pooler for DATABASE_URL. Never commit credentials.

Run npm run migrate from backend on the target database before starting Node. Set the Supabase Auth site URL to SITE_URL and allow the exact /account.html redirect on that origin. Run npm start and open http://localhost:3000/account.html for local testing. Production uses the Vercel API entrypoint and the same origin for cookies. Keep DIRECT_URL out of Vercel.

Run npm test to exercise the migration and session lifecycle against disposable PGlite with simulated email authentication. No live customer credentials are used.
