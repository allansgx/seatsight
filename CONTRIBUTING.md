# Contributing to Seatsight

Thanks for your interest! Seatsight is a portfolio project, so changes are reviewed with care for both code and visual polish. Small, focused pull requests are the easiest to accept.

## Before you start

- For anything bigger than a bug fix or a typo, please [open an issue](https://github.com/allansgx/seatsight/issues) first to talk it through.
- `main` is production: every merge is published to https://seatsight-olive.vercel.app/. Work happens on `feature/development`, so **open your pull request against `feature/development`**.

## Running it

You need Node 22.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit and architecture tests
npm run build    # type-check + production build
```

`npm test` and `npm run build` must pass; CI runs both on every pull request.

## How the code is organised

[`CLAUDE.md`](CLAUDE.md) holds the full project rules. The essentials:

- **Everything comes from the room config** (`src/config/rooms/`). Never hard-code seat or object positions.
- **Calculations are pure functions in `src/domain/`** (no React, no three.js), each with a Vitest test in `src/domain/__tests__/`.
- **Dependencies point one way:** `config` ← `domain` ← `store` ← `three` / `ui`. The 2D interface (`ui/`) loads the 3D scene only lazily. `src/__tests__/architecture.test.ts` checks these rules; if it fails, move the code rather than changing the test.
- **All interface text lives in `src/copy/`**: add every new string to both `en.ts` and `pt.ts` (Brazilian Portuguese) and read it with `useCopy()`.
- **Colours, fonts and timings come from `src/design/tokens.ts`**; CSS goes in the file for its part of the page in `src/design/styles/`.

## Visual changes

- Keep the style: low-poly, flat colours, the wine/plum palette, teal `#3ee0c0` as the only accent. No external models or images.
- Respect `prefers-reduced-motion`, and call `invalidate()` after changing the scene (it renders on demand).
- Add before/after screenshots to the pull request, on desktop and on a 390 px wide phone.

## Commits and pull requests

- Write commit messages in English, in the imperative ("Add seat tooltip", not "Added…").
- One topic per pull request; fill in the template's checklist.
- By contributing, you agree that your work is released under the project's [MIT license](LICENSE).
