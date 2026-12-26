# Deploying TaskBridge (free)

| Part | Service | Folder |
| --- | --- | --- |
| Database | TiDB Cloud Starter (MySQL compatible) | - |
| API (Laravel) | Render, free web service (Docker) | `backend` |
| Website (React) | Vercel, Hobby plan | `frontend` |

Files used for the deploy:

- `backend/Dockerfile`: PHP 8.3 + Apache image for the API.
- `backend/docker/start.sh`: runs on every start: uses Render's port, caches config, runs `migrate --force`, and seeds the demo data the first time (`SEED_ON_EMPTY=true`).
- `backend/app/Console/Commands/SeedIfEmpty.php`: `php artisan app:seed-if-empty` seeds only when the `users` table is empty.
- `backend/.dockerignore`: keeps `.env`, `vendor` and tests out of the image.
- `render.yaml`: Render Blueprint with all the environment variables.
- `frontend/vercel.json`: sends every page address to `index.html` (React Router).

## 1. Database: TiDB Cloud

1. Sign up at https://tidbcloud.com and create a **Starter** cluster (free, no card).
2. Open **Connect**, choose "General", and create a password.
3. Write down `HOST`, `PORT` (4000), `USERNAME` (looks like `xxxx.root`) and the password.
4. In **SQL Editor** run: `CREATE DATABASE taskbridge;`

## 2. API: Render

1. Push the project to a GitHub repo that you own (Render needs access to it).
2. On https://render.com: **New > Blueprint**, pick the repo. Render reads `render.yaml`.
3. Fill the secret values:

| Key | Value |
| --- | --- |
| `APP_KEY` | output of `php artisan key:generate --show` (run it locally) |
| `APP_URL` | `https://taskbridge-api.onrender.com` (your service address) |
| `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` | your Vercel address, e.g. `https://taskbridge.vercel.app` |
| `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD` | from TiDB |
| `SEED_ADMIN_PASSWORD` | a strong password for `admin@masterpiece.com` |
| `GEMINI_API_KEY`, `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET` | your keys (can be empty, the site still works) |

4. The first deploy takes a few minutes. Check `https://<your-api>.onrender.com/up` shows a green page.
5. After the first start you can set `SEED_ON_EMPTY=false` (it is safe to keep it: it never seeds twice).

## 3. Website: Vercel

1. On https://vercel.com: **Add New > Project**, pick the same repo.
2. **Root Directory**: `frontend`. Framework: Vite.
3. Environment variable: `VITE_API_URL = https://<your-api>.onrender.com/api`
4. Deploy, then put the Vercel address in Render's `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` (Render redeploys by itself).

## 4. Stripe (optional)

In Stripe Dashboard > Developers > Webhooks add the endpoint
`https://<your-api>.onrender.com/api/stripe/webhook` and copy its signing secret to `STRIPE_WEBHOOK_SECRET`.

## Good to know (free plans)

- Render sleeps after 15 minutes without visits. The first request after that takes about a minute.
- Files uploaded on Render (task files, avatars) are lost when the server restarts or redeploys. The database data stays (it is on TiDB).
- Every `git push` redeploys Render and Vercel automatically.
- Never push `.env`. Keys go only in the Render and Vercel settings.
