# Kuthban 1 — residential sales platform

Next.js + TypeScript + React Three Fiber. The building is presented on film; the one live-3D piece is the floor-plate model, where a buyer picks a residence.

```bash
npm install
npm run dev        # http://localhost:3000
npm run validate   # plan measurements, furniture clearances, reachability
npm run build && npm run test:e2e
```

## How the site works

1. **Home** — a looping film of the tower (`public/media/hero.mp4`). The floor list on the side shows availability and the starting price for each floor.
2. **Floor** — choosing a floor opens it as a floating architectural model (only that floor is drawn). Ground floor: shops and lobby. Level 1: residents' gym and prayer rooms. Levels 2–9: six residences each (48 in total). Roof: shared terrace.
3. **Residence** — selecting a residence shows its price, area, rooms, plan, instalment calculator, favourites, compare, WhatsApp and reservation.
4. **Walkthrough** — a film of the furnished residence plus a still of each room (`public/media/tours/`).

## Layout

| Path | What it holds |
|---|---|
| `src/engine/` | Reusable building engine: plans → geometry, collision, validation. |
| `src/projects/residential-tower/` | This project's data: plan, amenity level, heights, units. |
| `src/lib/runtime.ts` | three.js runtime: floor focus, section cut, residence isolation. |
| `src/components/scene/` | R3F scene: world, studio lighting, post-processing, camera, hotspots. |
| `src/components/ui/` | Home film, floor rail, residence drawer, walkthrough, availability, compare, booking. |
| `src/app/api/` | `GET /api/units`, `GET /api/units/:id`, `POST /api/leads`. |
| `scripts/` | Asset fetchers, plan validator, tour camera picker, walkthrough assembler. |

## Media pipeline

The films and stills are generated from the project's own 3D model, so they match the plans:

1. `npx tsx scripts/tour-cameras.ts` picks a camera position in each main room of every residence type.
2. Those views are rendered from the model and finished as photoreal stills (Higgsfield). The stills go in `media-src/<TYPE>/<room>.png`; optional motion clips go beside them as `<room>.mp4`.
3. `node scripts/build-tours.mjs` joins each type's rooms into one walkthrough film with cross-fades and writes `src/config/tours.json`. Type F mirrors type D.

## Sales data and CRM

Residence IDs are `K1-LLFF` (level, flat). **Prices and statuses are sample data** until the sales system is connected:

| Variable | Purpose |
|---|---|
| `CRM_UNITS_URL` | `GET` → `{ units: [{ id, status, price }] }`, overrides the sample inventory. |
| `CRM_WEBHOOK_URL` | Reservation and enquiry leads are `POST`ed here as JSON. |
| `CRM_API_TOKEN` | Bearer token sent to both. |
| `NEXT_PUBLIC_WHATSAPP` | Sales WhatsApp number, international format without `+`. |

Without a webhook, leads are appended to `data/leads.jsonl` locally; on Vercel they are only written to the function log.

## Assets

Textures, HDRI lighting and some furniture models are from Poly Haven (CC0), fetched by `scripts/fetch-assets.mjs` and `scripts/fetch-models.mjs`.
