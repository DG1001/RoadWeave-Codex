# RoadWeave Frontend

Local single-page app built with Vite + React 18, React Router, React-Leaflet, and React-Markdown.

## Scripts
- `npm install` — install deps
- `npm run dev` — start dev server on port 5173
- `npm run build` — production build
- `npm run preview` — preview build

## Env
Create `frontend/.env`:
```
VITE_API_BASE_URL=http://localhost:5000/api
```

## Notes
- The map uses OpenStreetMap tiles. Content coordinates auto-fit bounds when available.
- Public view at `/p/:token` fetches trip, content, calendar, and supports reactions.
- Styling is minimal and dark-mode by default.

