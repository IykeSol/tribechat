# TribeChat — Vercel Deployment

Deploy as **two separate Vercel projects** from this one repo: the **frontend** (root: `frontend`) and the **backend** (root: `backend`). Deploy the backend first so you have its URL for the frontend.

---

## 1. Backend (`backend/`)

Already serverless-ready: `backend/api/index.js` exports the Express app and `backend/vercel.json` routes all requests to it. `app.listen()` is skipped automatically on Vercel.

**Vercel → New Project → set Root Directory to `backend`.**

### Backend environment variables (Vercel → Settings → Environment Variables)
Set the same keys you have in `backend/.env`:

| Key | Notes |
|---|---|
| `NODE_ENV` | `production` |
| `SUPABASE_URL` | your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret** — server only |
| `SUPABASE_ANON_KEY` | |
| `SUPABASE_STORAGE_BUCKET` | e.g. `media` |
| `JWT_SECRET` | **strong random string** |
| `JWT_EXPIRE` | e.g. `7d` |
| `RPC_URL` | Sepolia RPC — **required** for payment verification |
| `CHAIN_ID` | `11155111` |
| `CONTRACT_ADDRESS` | deployed contract |
| `PLATFORM_OWNER_ADDRESS` | receives premium payments |
| `PREMIUM_PRICE_ETH` | `0.01` |
| `PREMIUM_PLUS_PRICE_ETH` | `0.05` |
| `MIN_IMPRESSIONS_FOR_KEYS` | `5` |
| `FRONTEND_URL` | the deployed frontend URL (for CORS) — set after step 2 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | for Google login |
| `GOOGLE_CALLBACK_URL` | `https://<backend-url>/api/auth/google/callback` |
| `MAX_FILE_SIZE`, `ALLOWED_FILE_TYPES` | optional |

> Do NOT set `VERCEL` yourself — Vercel sets it automatically.

---

## 2. Frontend (`frontend/`)

**Vercel → New Project → Root Directory `frontend`.** Framework preset: **Vite**. `frontend/vercel.json` handles SPA routing.

### Frontend environment variables
| Key | Value |
|---|---|
| `VITE_API_URL` | `https://<backend-url>/api`  ← the backend from step 1, **with `/api`** |
| `VITE_CONTRACT_ADDRESS` | deployed contract address |
| `VITE_CHAIN_ID` | `11155111` |
| `VITE_NETWORK_NAME` | `Sepolia` |
| `VITE_RPC_URL` | Sepolia RPC (public/restricted key — this ships to browsers) |
| `VITE_CDN_URL` | optional |

---

## 3. After both are deployed
1. Set the backend's `FRONTEND_URL` to the frontend's Vercel URL, and **redeploy the backend** (CORS).
2. In **Google Cloud Console → Credentials**, add the production redirect URI: `https://<backend-url>/api/auth/google/callback`.
3. In **Supabase → SQL Editor**, run migrations **002 → 007** (in `backend/migrations/`) if you haven't.
4. In **Supabase → Storage**, the `media` bucket auto-creates on first upload (public).

---

## Notes / caveats
- **Payments are verified on-chain** using `RPC_URL`; if it's unset the backend logs a warning and skips verification. Keep it set in production.
- `sharp` (image processing) runs on Vercel's Node runtime; if an image upload fails in prod, check the function logs.
- Serverless functions are stateless — the in-memory rate limiter resets per cold start (fine, it's best-effort).
- Alternative: the backend also runs unchanged on **Render/Railway** (persistent Node server) if you prefer that over Vercel serverless.
