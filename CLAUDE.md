# Seatsight: project rules

3D cinema seat picker (Vite + React + TS + R3F + Zustand + GSAP). Portfolio piece: visual polish is a requirement, not a nice-to-have.

## Architecture
- `src/config/`: room JSON + zod schema. Geometry is always derived from config; never hard-code seat positions.
- `src/domain/`: **pure functions only** (no React, no Three). Every calculation (layout, view quality, occlusion, logistics, occupancy) lives here and has Vitest tests in `__tests__/`.
- `src/store/`: Zustand, the single source of truth shared by the 3D scene and the 2D UI.
- `src/store/urlState.ts`: what a link carries (seat, group, crowd, height, view, lang) as nuqs parsers. The store reads the address once at start-up; `useUrlSync` then only writes it (replace, throttled). Defaults stay out of the address.
- `src/three/`: R3F components. Seats/people use InstancedMesh; colours via `setColorAt`. The root keeps only what assembles the scene (`CinemaCanvas`, `Lighting`, `Intro`, `AdaptiveResolution`, shared `geometry.ts`); the rest goes by subject: `room/` (anything built into the room: walls, screen, seats, fixtures, exits and their materials/layout helpers), `people/` (audience, avatar, friends, tall person), `camera/` (rig, poses, controls).
- `src/audio/`: Web Audio engine. `src/input/`: browser device APIs (motion permission). `src/hooks/`: generic React hooks with no app knowledge (reduced motion, fullscreen).
- `src/ui/`: 2D interface. All copy comes from `src/copy/`: `en.ts` defines the shape, `pt.ts` (Brazilian Portuguese) must fill the same keys (the `Copy` type enforces it). Components read it with `useCopy()`; never import `en.ts` directly. Any new text goes in both files.
- `src/design/tokens.ts`: every colour, font, radius and timing. CSS reads them as variables. Only look-and-feel goes here: physical facts the maths uses (body sizes, room data) belong in `domain/` or `config/`.
- `src/design/styles/`: one CSS file per part of the page; `global.css` only `@import`s them. The import order is the cascade order: put new rules in the file of their part, and phone/tablet overrides in `responsive.css`, which stays last.

## Structure rules
`src/__tests__/architecture.test.ts` enforces the first four; if it fails, move the code, don't loosen the test.
- Dependencies point one way: `config` ← `domain` ← `store` ← `three` / `ui`. `domain` imports only `domain` and `config`; `store` never imports `three`, `ui` or `audio`; `three` never imports `ui`.
- `ui` reaches the 3D scene only through the lazy `import('../three/CinemaCanvas')` in `SceneCard`, so the 2D page ships without three.js. No static imports of `three/`, `three`, `@react-three/*` or `gsap` from `ui`.
- Every `domain/` module is imported by at least one test. A new module gets its own `__tests__/<module>.test.ts`.
- Source files live in the folders listed above. A new top-level folder needs a line here and in the test's `FOLDERS` first; prefer a subfolder of an existing one.
- When a flat folder passes ~15 files, group it by subject in subfolders (as `three/` is). Don't create a folder for a single file.
- A file over ~300 lines is a sign to split by responsibility (current exception: `audio/engine.ts`, one class; split the music sequencer out if it grows).
- Names: components `PascalCase.tsx` (one exported component, named like the file); modules and hooks `camelCase.ts` (`useX` for hooks); CSS `kebab-case.css` named after the part of the page. No `utils`/`helpers`/`misc` files: name a file after what it computes.
- Logic that has no React or Three in it goes to `domain/` even if only one component uses it; a component keeps only wiring and drawing.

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
