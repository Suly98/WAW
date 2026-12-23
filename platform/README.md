# Kuthban 1 — residential sales platform

Next.js + TypeScript + React Three Fiber. The building is presented on film; a visitor turns the tower, walks into its homes and reserves one.

```bash
npm install
npm run dev        # http://localhost:3000
npm run validate   # plan measurements, furniture clearances, reachability
npm run build && npm run test:e2e
```

## How the site works

One canvas (`src/stage`) shows the whole visit, and sand carried by the wind is how each place gives way to the next. No 3D engine is loaded on the public page.

1. **Opening** — a dune whose sand rises into the tower. It plays once per visit and can be skipped.
2. **Tower** — 240 photographs of a full turn in three lights. Between two photographs every pixel moves along its own motion (`turn/flow.bin`), so the turn has no steps. Even floors show Flats 01–03 and odd floors Flats 04–06 (24 show residences), plus the roof garden and Level 1.
3. **Approach** — the tower turns to the chosen residence and a short film pushes in on it.
4. **Model** — the residence on the sand, with facts, price and its rooms marked. The visit goes on by itself unless the visitor takes over.
5. **Rooms** — photographs with depth: the camera moves through them, and the visitor can look around.
6. **End** — the tower at sunset with that residence alight, and the ways to reserve it.

"Residences" and "Availability" open any home directly; the booking table lists all 48. A booking request goes to the CRM when `CRM_WEBHOOK_URL` is set. Until then the last step sends it to the sales WhatsApp, already written.

Without a graphics card the same visit runs on plain pictures, and with reduced motion it has no camera moves. Residence data lives in `src/config/showcase.ts`, room order in `src/config/journey.ts`.

`/model` is an internal page with the live 3D floor model. It is only used to render the reference frames that the films and stills are generated from.

## Layout

| Path | What it holds |
|---|---|
| `src/stage/` | The canvas every scene is drawn on: turn, films, photographs with depth, sand. |
| `src/engine/` | Reusable building engine: plans → geometry, collision, validation. |
| `src/projects/residential-tower/` | This project's data: plan, amenity level, heights, units. |
| `src/lib/runtime.ts` | three.js runtime: floor focus, section cut, residence isolation. |
| `src/components/scene/` | R3F scene: world, studio lighting, post-processing, camera, hotspots. |
| `src/components/ui/` | The journey, navigation, residences, availability, compare, booking. |
| `src/app/api/` | `GET /api/units`, `GET /api/units/:id`, `POST /api/leads`. |
| `scripts/` | Asset fetchers, plan validator, tour camera picker, walkthrough assembler. |

## Media pipeline

Pictures and films are generated from the project's own 3D model, so they match the plans. Sources stay in `media-src/` (not in git).

1. The model is rendered along the camera paths in `src/cinema/shots.ts` and finished as photoreal films and stills. `scripts/build-cinema.mjs` and `scripts/build-light.mjs` cut the turn in each light.
2. `scripts/flow.py` measures the motion between neighbouring photographs; `scripts/depth.py` estimates depth for rooms and models; `scripts/plan-spots.ts` finds where each room sits on its model.
3. `node scripts/build-stage.mjs` writes everything the site serves to `public/media` and `src/config/stage.json`. `--only turn,plan,…` rebuilds a part.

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
