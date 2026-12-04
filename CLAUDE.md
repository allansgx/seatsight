# Seatsight: project rules

3D cinema seat picker (Vite + React + TS + R3F + Zustand + GSAP). Portfolio piece: visual polish is a requirement, not a nice-to-have.

## Architecture
- `src/config/`: room JSON + zod schema. Geometry is always derived from config; never hard-code seat positions.
- `src/domain/`: **pure functions only** (no React, no Three). Every calculation (layout, view quality, occlusion, logistics, occupancy) lives here and has Vitest tests in `__tests__/`.
- `src/store/`: Zustand, the single source of truth shared by the 3D scene and the 2D UI.
- `src/store/urlState.ts`: what a link carries (seat, group, crowd, height, view, lang) as nuqs parsers. The store reads the address once at start-up; `useUrlSync` then only writes it (replace, throttled). Defaults stay out of the address.
- `src/three/`: R3F components. Seats/people use InstancedMesh; colours via `setColorAt`.
- `src/ui/`: 2D interface. All copy comes from `src/copy/`: `en.ts` defines the shape, `pt.ts` (Brazilian Portuguese) must fill the same keys (the `Copy` type enforces it). Components read it with `useCopy()`; never import `en.ts` directly. Any new text goes in both files.
- `src/design/tokens.ts`: every colour, font, radius and timing. CSS reads them as variables.
- `src/design/styles/`: one CSS file per part of the page; `global.css` only `@import`s them. The import order is the cascade order: put new rules in the file of their part, and phone/tablet overrides in `responsive.css`, which stays last.

## Visual rules
- Stylised low-poly, flat colours, baked per-face shading (`shadeByNormal`). No external models or images.
- Palette: wine / burgundy / plum, mauve ambient light, shadows tend to dark wine (never pure black).
- Teal `#3ee0c0` is the ONLY accent (active button, selection, focus, avatar).
- Concept: the cinema ticket and the moment before the film. Titles in Fredoka 600, a rounded sans (sentence case, never italic), numbers/codes/signs in IBM Plex Mono, body DM Sans.
- The selected seat is a cream paper ticket (`SeatTicket`); the panel below it is four tabs (Pick, View, Exit, Sound). Don't add sections that make the page scroll on desktop: put them in a tab.
- Coordinate system: screen wall at z = 0 facing +z, audience towards +z, y up, seat 1 on the left (-x).

## Performance
- `frameloop="demand"`: call `invalidate()` after any change. The film runs on a 30 fps heartbeat, paused when the tab is hidden or reduced motion is on.
- Respect `prefers-reduced-motion` (instant camera moves, frozen film).

## Workflow
- Phases: 1 room + modes ✔ · 2 view score + tall person ✔ · 3 logistics + crowd ✔ · 4 spatial audio ✔ · 5 gyro + accessible grid ✔ · 6 perf, README, deploy ✔ (Vercel) · 7 heat map + group seats ✔.
- Deploy: Vercel builds and publishes every push to `main` (https://seatsight-olive.vercel.app/), previews for other branches. The site is served from `/`; `vercel.json` sets the asset cache. `.github/workflows/ci.yml` only checks tests and the build.
- After visual changes, screenshot the three camera modes (desktop and 390px mobile) and compare with the reference prints.
- `npm test`, `npm run build` must pass before finishing a phase.
