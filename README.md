# RoadWeave Starter

A minimal, end‑to‑end starter for a collaborative travel blogging app. It includes a Flask API (JWT auth, trips, travelers, entries, public content, reactions) and a Vite + React frontend (public blog view with map/calendar/reactions, and an admin UI). AI content generation is stubbed for later integration.

## Structure
- `backend/` Flask app (SQLAlchemy models, JWT, routes)
- `frontend/` Vite + React app (public + admin UIs)
- `tests/` Pytest smoke tests for the API
- `Makefile`, `requirements.txt`, `.env.example`, `AGENTS.md`

## Prerequisites
- Python 3.10+ and Node.js 18+

## Backend
- Install deps: `make setup`
- Configure env: copy `.env.example` to `.env` and adjust secrets (e.g., `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `DATABASE_URL`, `UPLOAD_FOLDER`).
- Run server: `make run` (http://localhost:5000)
- Test: `make test`

## Frontend
- Configure API base URL: create `frontend/.env` with `VITE_API_BASE_URL=http://localhost:5000/api`.
- Install deps: `cd frontend && npm install`
- Dev server: `npm run dev` (listens on 0.0.0.0:5173)
- Dev proxy: Vite proxies `/api` → `http://localhost:5000`, so the frontend can call `/api/...` without absolute URLs. No `.env` is required for dev.

## Quick API Glance
- Admin login: `POST /api/admin/login` → `{ token }`
- Trips CRUD helpers: `GET/POST /api/admin/trips`
- Add traveler: `POST /api/admin/trips/:id/travelers`
- Traveler entry: `POST /api/traveler/:token/entries` (text or file upload)
- Public content: `GET /api/public/:publicToken/content`
- Reactions: `GET/POST /api/public/:publicToken/reactions/:contentId`

## Admin UI
- Visit `/admin/login` (frontend). Sign in with backend creds from `.env`.
- Manage trips, travelers, visibility, reactions, language. Edit entry coordinates and toggle disabled status.

## App URLs
- Public blog: visit `/p/:publicToken` in the frontend (e.g., `http://localhost:5173/p/PUBlIC_TOKEN`).
- Traveler capture: visit `/t/:travelerToken` to submit text/photo/audio for a trip.
- Admin: `/admin` after login, or `/admin/login` to sign in.

### Getting Tokens
- Public token: shown in the Admin Dashboard after you create a trip (`Public: true • Token: ...`). If public is disabled, enable it to generate one.
- Traveler token: add a traveler in the Admin Dashboard; the generated token is listed under the trip’s Travelers.

## Notes
- DB defaults to SQLite in the repo directory; use `DATABASE_URL` to change.
- CORS is enabled for local dev.
- AI: set `GEMINI_API_KEY` and (optional) `GEMINI_MODEL` (default `gemini-2.5-flash-lite`). The service uses the latest `google-generativeai` (>=0.7.0). If the model isn’t available, the API falls back to a local summary.
- Formatting/linting are not enforced; see `AGENTS.md` for conventions.

### Uploads
- Configure `MAX_UPLOAD_MB` (default 64) in `.env` to set the maximum request size for uploads. Ensure your proxy allows bodies of at least that size.
- Image uploads are recompressed server-side to optimized JPEG (max side 1920px, quality ~85) to reduce storage and bandwidth. Original EXIF is stripped for privacy.
- Thumbnails are generated (max side ~480px) and used in the public feed for faster rendering; clicking the image opens the full-size asset.
- Client-side: the traveler capture UI downsizes large images before upload (~1600px max side, JPEG quality ~0.82) to avoid 413 errors and speed up uploads.
 - A checkbox in the Traveler UI lets users upload the original image (skipping client-side compression). Server-side optimization still applies after upload.

### Production
- Keep frontend default base URL as `/api` when serving both apps behind the same domain/path.
- If the API is on a different origin, set `VITE_API_BASE_URL` to the full API URL before building (`npm run build`).
