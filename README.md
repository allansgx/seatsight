# Seatsight

**Preview the view from every cinema seat before you book.** Pick a seat and sit in it in 3D: see how big the screen looks, whether a tall person in front would block the subtitles, how far you are from the exit, and what the sound is like from there.

**Live demo:** https://seatsight-olive.vercel.app/

![Seatsight: the first-person view from seat F8, next to the seat map and the occupancy slider](docs/overview.jpg)

> The session, room and occupancy are fictional demo data.

## What it does

| | |
|---|---|
| ![First-person view from the seat](docs/seat-view.jpg) | **From seat.** First-person view at your own eye height. Drag (or use the arrow keys) to look around, scroll or pinch to zoom. On a phone, turn on **Motion** and move the device to look around. The button in the corner (or F11 on a desktop) takes any view to full screen (Esc to leave), where the seat panel opens as a drawer over the scene; the **?** button lists the controls. |
| ![The whole room from above, with the lit route to the exit](docs/exit-route.jpg) | **Whole room.** Orbit all the way round the auditorium, behind the seats too: the camera rides the walls, so it always takes in the whole room (zooming narrows the lens, and turning lets the zoom go). Click any free seat. The crowd slider fills the room in arrival order; **Light my way out** draws floor lights from your seat to the nearest door. |
| ![Third-person view of your avatar in the seat](docs/see-me.jpg) | **See me.** A third-person view of you in the seat, scaled to the height you set. |
| ![A tall person seated in front, partly covering the screen](docs/tall-person.jpg) | **Height check.** Set your own height, then seat someone tall in front of you and see exactly how much of the screen and the subtitle band they hide. |

**Coming with others?** Pick how many of you there are (up to 6) and Seatsight suggests the three best blocks of free seats side by side, with each block's view, how many people have to stand up and how much a tall person in front could hide. Hover a suggestion to light it up in the room, or click any free seat and the group sits down around it. Your friends appear next to you in 3D, and you can switch to any of their seats to see their view.

The seat you pick is printed as a **ticket** at the top of the panel: seat code, row, aisle, view score and a one-line verdict. Below it, four tabs hold the rest, so nothing needs a long scroll: **Pick** (seat map, group size, occupancy), **View** (score breakdown, height check), **Exit** and **Sound**.

**Share** on the ticket sends the cinema exactly as you see it. The address keeps your seat, your group, the occupancy, your height and the camera view (`?seat=E6&group=E5,E6,E7&crowd=60`), so the link opens the same room for whoever gets it. A phone opens its share sheet and a desktop copies the link. The interface comes in **English and Brazilian Portuguese**: the browser's language picks one, and the EN · PT switch in the header changes it on the spot, along with the film title and the exit signs in 3D.

Each seat also gets:

- **A heat map:** colour every seat, on the map and in 3D, by its view score, by how much of the subtitles a tall person in front would hide, or by how good the sound is there. The best free seats stand out at a glance.
- **A view score (0–100)** from screen size in your field of view, how far off-centre you sit, and the neck angle to the centre of the screen. The View tab explains which factor costs the most points, and gives the seat's clearance over the row ahead (the sightline "C-value" auditorium designers use).
- **Getting in and out:** how many people stand up for you, walking distance, time and steps to the exit, and the distance to the restrooms.
- **Sound from this seat:** a generated soundtrack played through five virtual speakers with HRTF panning, so you hear the left/right balance and the surround envelopment of that seat. There is also a speaker check. In "From seat" the sound turns with your head.

## Design

The idea behind the look is the cinema ticket and the moment before the film starts.

- **Opening:** the page loads with the house lights on and the curtain closed. The lights dim, the curtain opens and a film-leader countdown (3, 2, 1) runs on the screen before the film fades in. For a few seconds, and again each time you pick a seat, the film's title names the seat you're looking from. With reduced motion it starts straight on the film.
- **The film lights the room:** a day in the hills, night, dawn, sunset and dusk, fading one into the next. The screen lights the auditorium in the colour of what is showing (warm at sunset, blue at night), and the projector beam and the stage spill follow it.
- **The room:** pleated fabric on the side walls, with warm sconces whose light falls across the folds (dimmed, not off, once the film starts); a beamed ceiling with small downlights; upholstered seats with a headrest and cup holders.
- **Type:** Fredoka, a rounded sans in semibold, for titles; IBM Plex Mono for numbers, codes and the exit signs (like print on a ticket), DM Sans for text.
- **Details:** a header set like opening credits (the dot of the "i" in the name is your seat, in teal), light film grain on the background, perforated lines between sections, and a cream paper ticket with a tear-off stub and a barcode drawn from the seat code.
- **Palette:** wine, burgundy and plum, with teal as the only accent.

## How the numbers are worked out

Everything is computed from a single room description, [`src/config/rooms/room4.json`](src/config/rooms/room4.json): room size, screen, rows, rake, curvature, aisles, doors and speakers. It is validated with zod. Nothing in the scene is hand-placed.

The sizes follow real cinemas: 1.2 m between rows (the minimum in the UNIC cinema design handbook), 60 cm seat centres and a 45 cm seat height (as in manufacturers' data sheets), seated eyes 1.15 m above the floor, and the top of the head about 10 cm above the eyes, as sightline guides assume. The 34 cm rise per row is typical of stadium seating. In the aisles each row is split into two 17 cm steps, as codes require for aisle stairs, with a light on every step.

- **View score:** angular screen width (ideal 45–60°), horizontal offset from the centre line (ideal under 8°) and vertical neck angle (ideal −6° to 12°). Each becomes a 0–1 plateau score; they are weighted 40/30/30, and the worst factor pulls the total down further.
- **Occlusion:** the person in front is drawn as a faceted low-poly bust and measured as the simple volumes that wrap it: a sphere for the head and hair and a cylinder for the torso, both scaled to their height. Everyone sits back against the backrest, so a bigger body grows forward from it. The screen is sampled as a grid of points, and a ray is cast from your eyes to every sample. The result is the share of the screen and of the subtitle band (bottom 20%) that is hidden. It is compared with an average 175 cm adult and with the same room without stadium rake.
- **Your height:** only the body above the cushion scales, so seated eye height is `0.45 m + 0.70 m × height / 175 cm`. A 35 cm difference in height moves your eyes about 12 cm.
- **Sightline clearance:** the line from your eyes to the bottom edge of the screen, measured above the eyes of the person in the row ahead. About 12 cm or more keeps their head below the picture.
- **Logistics:** routes follow the row lane, then an aisle, the cross-walk and finally the door. Steps are counted along the way. The side of the row that makes fewer people stand up wins; ties go to the shorter walk. Walking speed is 1.1 m/s.
- **Sound:** inverse-distance attenuation (reference 4 m) from each speaker to your ears. Balance is the left-versus-right gain difference; envelopment is the share of energy that comes from the surrounds.
- **Groups:** every run of free neighbours in a row (never across an aisle) is rated 55% view, 20% tall-person risk, 15% sound and 10% people standing up. The worst view in the block pulls the rating down, so nobody is stuck with a bad seat for the others' sake. The three best blocks that don't overlap are suggested.
- **Heat map:** each layer has a fixed scale, so a colour always means the same thing: view score 40 → 100, subtitles hidden 25% → 0%, and a sound score that is half left–right balance and half being inside the surround field. The colours form a single-hue ramp whose lightness rises with the value, so they read without relying on hue.

All of this lives in [`src/domain/`](src/domain) as pure functions with Vitest tests.

## Accessibility

- The seat map is an **ARIA grid with a roving tabindex**: Tab lands on your seat, the arrow keys move around the room, Home/End jump to the ends of a row, Page Up/Down to the front and back rows, and Enter or Space picks a seat.
- Every seat is announced with its state, view score and whether it is an aisle seat. Taken seats stay reachable and are announced as unavailable.
- Keyboard focus in the grid highlights the same seat in 3D, and picking a seat in 3D moves the grid's focus.
- The panel tabs follow the ARIA tabs pattern: the arrow keys move between them, Home/End jump to the first and last.
- A "Skip to the seat map" link (it opens the Pick tab), visible focus rings, and live regions for changes in the scene and the occupancy.
- `prefers-reduced-motion` skips the opening, gives instant camera moves and a still film (a night frame, without the title).
- If WebGL fails, the seat map and the whole panel still work.

## Performance

- **Rendering on demand** (`frameloop="demand"`). The only thing that moves on its own is the film on the screen, which runs on a 30 fps heartbeat; it stops when the tab is hidden or reduced motion is on.
- **Instanced meshes:** about 46 draw calls for the whole room, even when it is sold out.
- **Capped pixel ratio** (1.5 on phones, 2 on desktop), no shadow maps, and flat shading baked into vertex colours.
- **Adaptive resolution:** the drawing buffer stays under about 3.2 million pixels, so a full-screen or Retina canvas renders slightly softer instead of dropping frames. While you drag the camera, frame times are measured; if the median is slower than about 40 fps, the pixel cap drops a step below what was drawn, down to a 0.6 pixel ratio at most. A step that doesn't make frames faster (the CPU is the bottleneck) is undone. The cap is in pixels, so leaving full screen gives the smaller canvas its sharpness back.
- **The 2D interface ships first** (≈ 100 KB gzipped). The 3D scene is lazy-loaded in parallel chunks: three.js (≈ 297 KB), React Three Fiber + GSAP (≈ 82 KB) and the scene code (≈ 15 KB). three.js has its own long-lived chunk, so app updates don't download it again.

## Tech

Vite · React 19 · TypeScript · React Three Fiber / three.js · Zustand · nuqs · GSAP · Web Audio API · zod · Vitest

```
src/
  config/   room JSON + zod schema
  domain/   pure maths: layout, view score, occlusion, logistics, sound, occupancy, input
  store/    Zustand: the single source of truth for the 3D scene and the 2D interface;
            nuqs keeps the address bar in step with it, for links
  three/    R3F scene: canvas, lighting and intro at the root;
            room/ (walls, screen, seats, exits, speakers), people/ (crowd, avatar), camera/
  audio/    Web Audio engine (generated soundtrack, HRTF panners, speaker check)
  input/    device motion permission
  hooks/    generic React hooks (reduced motion, fullscreen)
  ui/       cards, seat map, overlays
  copy/     all interface text, in English (en.ts) and Portuguese (pt.ts)
  design/   design tokens (colours, type, timing) and CSS
```

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # domain tests
npm run build    # type-check + production build in dist/
```

Every push to `main` is built and published by Vercel; other branches get their own preview link. GitHub Actions runs the tests and the build on each push and pull request ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)). [`vercel.json`](vercel.json) gives the hashed files in `/assets/` a one-year immutable cache.

The phone motion sensors need HTTPS, so try **Motion** on the deployed site rather than on a local network address.

## License

[MIT](LICENSE)
