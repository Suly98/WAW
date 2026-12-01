# Kuthban 1 — residential sales platform

Next.js + TypeScript + React Three Fiber. The building is presented on film; the one live-3D piece is the floor-plate model, where a buyer picks a residence.

```bash
npm install
npm run dev        # http://localhost:3000
npm run validate   # plan measurements, furniture clearances, reachability
npm run build && npm run test:e2e
```

## How the site works

Everything the visitor sees is film and stills; no 3D engine is loaded on the public page.

1. **Home** — a locked-off looping film of the tower (`public/media/hero.mp4`). Moving over the facade pauses the film and outlines a residence: each floor from 2 to 9 has two zones on the right-hand face and one on the left. Even floors show Flats 01–03, odd floors Flats 04–06 (24 show residences). The roof garden and the gym/prayer floor have zones too.
2. **Dive** — choosing a zone pushes the picture into that residence and hands over to a dive film (`public/media/dive/<TYPE>.mp4`) that ends on the furnished cutaway model (`public/media/cut/<TYPE>.jpg`).
3. **Model** — the cutaway with facts, price, reserve, save, compare and WhatsApp. The walkthrough starts by itself after a few seconds.
4. **Walkthrough** — the room-by-room film and a still of each room (`public/media/tours/`).
5. **Booking table** — "Availability" lists all 48 residences with status and price and leads to the reservation form.

Zones and the floor-to-type mapping live in `src/config/showcase.ts`, measured on the hero image. On touch screens the first tap shows the card and "Enter" starts the dive; the Residences list offers the same 24 without hovering.

`/model` is an internal page with the live 3D floor model. It is only used to render the reference frames that the films and stills are generated from.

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
3. Dive films are generated between two frames: a crop of the facade (start) and the cutaway model (end). They go in `media-src/dive/<TYPE>.mp4`.
4. `node scripts/build-tours.mjs` joins each type's rooms into one walkthrough film with cross-fades, encodes the dive films and writes `src/config/tours.json`. Type F's walkthrough mirrors type D.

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
