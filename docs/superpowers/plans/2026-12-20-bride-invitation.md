# Bride's-side 3D invitation: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A bride's-side Mehfil-e-Mangni invitation. It opens on a 3D arch room with closed blush drapes, passes through the room's French doors into the clouds, and ends in a heaven garden where the cards stand. The wording puts the bride first.

**Architecture:** Copy the groom's static site (`C:\Users\hp\Desktop\Engagement`, commit `fa45202`) into this folder and keep its engine: `main.js` (station path, input, warm-up), `cards.js` (CSS3D cards, scratch, countdown, map, calendar, share), `music.js`, `fireworks.js`, `florals.js` and `arch.js`. Replace the world (`world.js`) and the gate (`envelope.js` becomes `drapes.js`), and split the new world into focused modules: `room.js`, `clouds.js`, `garden.js`, and `flora.js` (instanced 3D roses shared by the room and the garden).

**Tech Stack:** plain HTML/CSS/ES modules with no build step; three.js r187 and GSAP 3.15.1, vendored; WebGL; puppeteer-core driving the installed Chrome for checks.

**Spec:** `docs/superpowers/specs/2026-12-20-bride-invitation-design.md`

## Global Constraints

- Same event as the groom's: Thursday, 7 January 2027, 9:00 PM (`2027-01-07T21:00:00+05:30`), Rhodium 7 Convention Hall, Pillar No. 245, Rajendra Nagar, Hyderabad.
- Bride first everywhere. The title, link preview, calendar entry and share text all read `Mehfil-e-Mangni of Rumaisa Ali`.
- Static site with no build step and no `package.json` at the root. Check tooling lives in `tools/` with its own `package.json`, and `.vercelignore` keeps `tools/` and `docs/` off the live site.
- WebGL only (`THREE.WebGLRenderer`). No WebGPU.
- Everything is made in code. No downloaded 3D models, and no use of the reference photo or any other photo.
- Phone budget, checked at 390×844 with touch (quality `low`): **≤ 40 draw calls and ≤ 300,000 triangles** at every station.
- Palette: blush `#F2C4BE`, peach `#F4A97E`, apricot `#F7C59F`, ivory `#FBF3E6`, warm gold `#C9A04E`, sage leaf `#8FA37E`. The arch band alone uses maroon `#7A1E25` and black `#1E1A1A` on ivory.
- Keep the groom's fonts and the `?s=`, `?open=1` and `?flat` URL parameters, along with reduced-motion support, the rotate screen and the flat fallback.
- The groom's folder and repository are never modified.
- Commit after each task, ending the message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Small and unusual screens** (360×640, 375×667, 820×1180, 1920×1080): every card must fit inside the screen and stay readable. → `fit` check in Task 7.
2. **Swiping back through the passage** (from Invitation to Welcome): the doors must close again, and the camera must never pass through a wall, a table or a card. → `passage-back` check in Task 6.
3. **YouTube or Google Maps blocked or slow** (as in some in-app browsers): no errors, the music button still shows, and nothing waits on them. → the harness blocks both by default, and `no-errors` runs with them blocked (Task 1).
4. **Bright clouds behind light-coloured cards:** the text must stay readable. Every card keeps an opaque ivory paper. The hero and dua cards, which have no paper, get a soft ivory veil behind their text. → each station screenshot is reviewed by eye in Tasks 4–8, and the `veil` check in Task 8 confirms the veil's computed background is not transparent.
5. **Double taps and scrolling during the opening:** a second tap, scroll or swipe while the drapes are opening must not restart or skip the opening. → `double-open` check in Task 5.

---

### Task 1: Project copy and browser check harness

**Files:**
- Create: everything copied from `C:\Users\hp\Desktop\Engagement` except `.git` (index.html, css/, js/, vendor/, assets/, README.md, .gitignore)
- Create: `tools/package.json` (devDependency `puppeteer-core`), `tools/check.mjs`, `.vercelignore` (`tools/`, `docs/`)
- Modify: `.gitignore` (add `tools/node_modules/`, `tools/shots/`)

**Interfaces:**
- Produces: `node tools/check.mjs [names...] [--desktop] [--viewport=WxH]`. It serves the project root on a free port with a small Node static server, launches `C:/Program Files/Google/Chrome/Application/chrome.exe` headless with `--use-angle=swiftshader --enable-unsafe-swiftshader --mute-audio`, and blocks requests to `youtube.com`, `youtube-nocookie.com`, `ytimg.com` and `google.com/maps`. By default it uses a phone viewport of 390×844 with `isMobile` and `hasTouch` on. Each named check prints `PASS name` or `FAIL name: reason`, screenshots go to `tools/shots/<viewport>/<name>.png`, and the exit code is 1 if any check fails. With no names it runs all checks.
- Produces helpers inside `check.mjs` that later checks use: `openPage(query, {reduced})` waits until `body` loses `is-loading`. `arrive(page, i)` calls `__invite.goTo(i)` and waits until `state.p === state.target`. `budget(page)` returns `{calls, triangles}` from `__invite.renderer.info.render` after one frame.
- `window.__invite` (set in `main.js`) gains `world` and `gate`, so checks can read `world.room.doorOpen` and `gate.opened`.

- [ ] **Step 1: Copy the groom's site and start the repository.** Copy everything except `.git`, run `git init`, and commit as `Start from the groom's invitation (Engagement_Design fa45202)`.
- [ ] **Step 2: Write `tools/check.mjs` with these first checks:**
  - `no-errors`: load `/`, wait 2 s, and assert there were no `pageerror` events and no console `error` messages.
  - `wording`: assert `document.title === 'Mehfil-e-Mangni of Rumaisa Ali'`, and that `meta[property="og:title"]` has the same content. The texts of `.hero-names > span` must be `['Rumaisa Ali', '&', 'Mohammed Owaisuddin']`. The `.st-invite .person` texts must be `['Rumaisa Ali', 'Mohammed Owaisuddin']`. The first `.st-invite .parents` must contain `Daughter of Mr. & Mrs. Mohammed Asif Ali` and the last must contain `Son of Mr. & Mrs. Mohammed Nazeeruddin`. Finally, `document.documentElement.outerHTML` and the fetched `/js/cards.js` text must contain none of `Danishuddin`, `Ruknuddin`, `86886` or `of Mohammed Owaisuddin`.
  - `placeholders`: list every `[data-todo]` element's `data-todo` and text. This check is informational and always passes.
  - `flat`: load `/?flat`, assert `body.flat`, and assert all 7 `.station` elements have a non-zero height. Then click `#open-btn` and assert `body.opened`.
- [ ] **Step 3: Run `cd tools && npm install && node check.mjs`.** Expected: `no-errors` and `flat` pass, `wording` fails (the copy still holds the groom's wording), and `placeholders` lists nothing.
- [ ] **Step 4: Commit:** `Add browser check harness`.

### Task 2: Bride-first wording, placeholders, palette and song

**Files:**
- Modify: `index.html` (title, meta, hero, invitation card, compliments, gate hint)
- Modify: `js/cards.js` (`EVENT`, ICS UID, share text)
- Modify: `js/music.js` (`SONG`)
- Modify: `js/florals.js` (`TOSS_KINDS` colours and wreath to the blush/peach palette)
- Modify: `css/style.css` (`:root` palette variables)

**Interfaces:**
- Produces: `EVENT.title = 'Mehfil-e-Mangni of Rumaisa Ali'` and `EVENT.details = 'With the blessings of Allah, you are cordially invited to the Mehfil-e-Mangni of Rumaisa Ali.'`. The share text is `'You are invited to the Mehfil-e-Mangni of Rumaisa Ali'`, and the ICS UID is `mehfil-e-mangni-20270107-rumaisa-owaisuddin`.
- Produces three placeholder elements marked `data-todo`:
  - `data-todo="memory"`: the whole `.memory` block, with the text `In loving memory of` / `Name to come` / `(Relation)`
  - `data-todo="compliments"`: `.hosts`, with the text `Names from Rumaisa's family`
  - `data-todo="phone"`: the `.phones` link, with `href="tel:+910000000000"` and the text `Phone number to come`
- Produces CSS variables `--blush`, `--peach` and `--blush-deep` (`#C9787A`). `--ink` stays a dark warm brown for legibility.

- [ ] **Step 1: Run `node tools/check.mjs wording`.** Expected: FAIL.
- [ ] **Step 2: Rewrite the text.** Follow the spec's "Wording" section exactly. The meta description reads: `With the blessings of Allah, you are invited to the Mehfil-e-Mangni of Rumaisa Ali on Thursday, 7 January 2027 at 9:00 PM, Rhodium 7 Convention Hall, Hyderabad.`. `og:image:alt` reads `Welcome to Mehfil-e-Mangni of Rumaisa Ali & Mohammed Owaisuddin, …`. Until the deploy link is known, `og:url` and `og:image` use the token `https://SITE_URL/`. The gate hint reads `Tap to open`.
- [ ] **Step 3: Set the song.** Confirm the YouTube ID of the official upload of "Kun Faya Kun" (A.R. Rahman, *Rockstar*) through `https://www.youtube.com/oembed?url=…&format=json`, using the web-fetch agent. Set `SONG = { id, start, end }` to a 45–60 s stretch that starts at the chorus, and update the header comment to say the song is a placeholder until the family confirms it.
- [ ] **Step 4: Run `node tools/check.mjs wording placeholders no-errors flat`.** Expected: all pass, and `placeholders` lists `memory`, `compliments` and `phone`.
- [ ] **Step 5: Commit:** `Bride-first wording, family placeholders, blush palette`.

### Task 3: Instanced 3D roses (`js/flora.js`)

**Files:**
- Create: `js/flora.js`
- Modify: `tools/check.mjs` (add `flora`)

**Interfaces:**
- Produces:
  - `export const PALETTE = { blush, peach, apricot, ivory, white: '#FFFFFF', deep: '#E8939E', leaf: '#8FA37E' }`, using the values from Global Constraints.
  - `export function roseGeometry(quality: 'low'|'high'): THREE.BufferGeometry`: a bloom about 1 unit across with its stem axis on −Y. Concentric cupped petals are built procedurally with vertex colours that darken towards the centre. It has **≤ 140 triangles** at `low` and **≤ 360** at `high`.
  - `export function leafGeometry(): THREE.BufferGeometry`: a curved leaf about 1 unit long with ≤ 16 triangles.
  - `export class FlowerField`:
    - `constructor({ scene, quality, maxRoses, maxLeaves })` creates two `InstancedMesh`es, `roseMesh` and `leafMesh`, with `MeshStandardMaterial` (roughness 0.7) and per-instance colour.
    - Methods:
      - `addRose(pos: Vector3, { scale = 0.12, color, up = Y })`
      - `addLeaf(pos, { scale = 0.1, dir })`
      - `addBouquet(center, { radius, count, palette: string[], dome = true, seed })`: a domed cluster with leaves round its rim
      - `addGarland(curve: THREE.Curve<Vector3>, { count, thickness, palette, seed })`
      - `finish()`: sets `.count` and flags the instance buffers for upload
    - It must cost exactly 2 draw calls, however many flowers are added.

- [ ] **Step 1: Write the `flora` check.** On `/?s=hero`, `page.evaluate` imports `/js/flora.js` and asserts that `roseGeometry('low').index.count / 3 <= 140` and `roseGeometry('high')… <= 360`. It then builds a `FlowerField` in a fresh scene, adds 3 bouquets and 1 garland, calls `finish()`, renders once with a throwaway `WebGLRenderer` on an offscreen canvas, and asserts `renderer.info.render.calls === 2`.
- [ ] **Step 2: Run it.** Expected: FAIL (module not found).
- [ ] **Step 3: Implement `js/flora.js`.** Petals are lathe-like curved quads rotated about Y in 3–4 rings, cupping inward towards the centre. The bouquet scatter uses the seeded `rng` from `textures.js`.
- [ ] **Step 4: Run `node tools/check.mjs flora`.** Expected: PASS.
- [ ] **Step 5: Commit:** `Instanced procedural roses and leaves`.

### Task 4: The arch room and the new world (`js/room.js`, `js/world.js`)

**Files:**
- Create: `js/room.js`
- Replace: `js/world.js` (the courtyard goes; it becomes the composer)
- Modify: `js/textures.js` (add `archBandTexture()`, `plasterTexture()` and `woodFloorTexture()`; remove the envelope-only and jali-only textures once nothing imports them)
- Modify: `js/main.js` (`START`, the hero station, remove the `jali` and `setReflection` calls, expose `world` on `__invite`)
- Modify: `tools/check.mjs` (add `room`, `budget`)

**Interfaces:**
- Produces `js/world.js`:
  ```js
  export const LAYOUT = {
    arch: { z: 0, halfW: 3.0, springY: 4.2 },          // posts to 4.2 m, then a semicircle: crown at 7.2 m
    room: { halfW: 7.5, front: 9, back: -8, height: 9.5 },
    doors: { z: -7.9, halfW: 1.25, height: 3.4 },       // French doors centred on the back wall
    garden: { y: 0, z0: -40, z1: -132, halfW: 10 },
    cloudSeaY: -3.5,
  };
  export function buildWorld({ scene, renderer, quality }) // → { mats: { gold, ivory, blushSatin }, flowers: FlowerField,
  //   room, burst(origin: Vector3, { count, speed, spread, up }), update(t, dt, camera) }
  ```
  - `burst` and its spark update are copied unchanged from the groom's `world.js` (lines 596–665).
  - The sky is a sphere with a gradient shader: zenith pale blue `#CFE0F0`, horizon blush `#F6D9CF`, and a warm sun glow `#FFE6B8`.
  - The PMREM environment for metals is built from that sky.
- Produces `js/room.js`: `export function buildRoom({ scene, mats, flowers, quality })` returns `{ group, doors: [Object3D, Object3D], get doorOpen(): number, drapeFrame: { left: number, right: number, top: number, bottom: number, z: number }, garlandCurve: THREE.Curve<Vector3>, update(t, dt, camera) }`.
  - The room contains:
    - cream-gold plaster walls and a light wood floor
    - the arch wall, with an opening cut by `LAYOUT.arch` and a 0.55 m painted band using `archBandTexture` (a maroon and black quatrefoil-and-star tile pattern on ivory with thin dark rules)
    - a stage platform with a white carpet
    - two carved ivory-and-gold chairs with blush cushions
    - a low table with three gold trays
    - two floor flower stands at the arch posts (bouquets on gold stands)
    - a wall lamp with a warm `PointLight` on each side (the light count stays fixed for the page's life)
    - the rose garland along `garlandCurve`, just inside the arch crown
    - French doors whose glass shows the bright sky
  - `update` swings the doors open as the camera moves from z = 2 to z = −6, eased with smoothstep, and closes them again if the camera goes back.
- `main.js`: `START = (0, 1.75, 8.5)`, looking at `(0, 2.9, -2)`. The hero station is `{ key: 'hero', pos: [0, 3.35, -2.6], yaw: 0, dist: 8.2, camDy: -1.2, fill: 0.84, fillH: 0.5, maxW: 3.4 }`.

- [ ] **Step 1: Write the checks.** `room`: open `/?s=hero` and assert `__invite.world.room.doorOpen === 0`. `budget`: open `/?s=hero` with reduced motion, `arrive` at each station that exists, and assert `calls <= 40 && triangles <= 300000`, printing the numbers.
- [ ] **Step 2: Run `node tools/check.mjs room budget`.** Expected: FAIL (`world.room` undefined).
- [ ] **Step 3: Implement `room.js` and the new `world.js`, and wire `main.js`.** Until Tasks 6–7 land, the stations after the hero keep temporary positions in front of the room's back wall, so the page keeps working.
- [ ] **Step 4: Run `node tools/check.mjs room budget no-errors wording`.** Expected: PASS. Look at `tools/shots/390x844/station-hero.png`. The arch, the stage and the gold names should be clear, and the text readable against the door glow.
- [ ] **Step 5: Commit:** `Arch room from the reference photo`.

### Task 5: The drapes gate (`js/drapes.js`)

**Files:**
- Create: `js/drapes.js`
- Delete: `js/envelope.js`
- Modify: `js/main.js` (`Envelope` → `Drapes`, `openEnvelope` → `openDrapes`, `#gate` hint placement via `medallionScreen`, and `gate.update` called every frame)
- Modify: `css/style.css` (gate hint under the medallion; `.flat-seal` restyled as a blush-and-gold medallion for the flat page)
- Modify: `tools/check.mjs` (add `gate`, `opening`, `double-open`, `replay`)

**Interfaces:**
- Consumes: `world.room.drapeFrame` and `world.room.garlandCurve` (Task 4), `T.sealTextures` (the gold Bismillah from the groom's seal) and `world.burst`.
- Produces: `export const OPENING = { glow: 0, part: 0.9, petals: 1.3, fly: 2.0 }`.
- Produces `export class Drapes`:
  - `constructor({ scene, world, quality })`
  - `layout(camera, startPos)`
  - `medallionScreen(camera): { x, y, r } | null`
  - `update(t, dt, pointer)`
  - `open({ reduced }): gsap.core.Timeline`
  - `dispose()`: removes only the medallion and its glow; the drapes stay, tied back
  - `get opened(): boolean`
- The drapes are two blush satin panels (`MeshPhysicalMaterial` with sheen 1 and sheen colour `#FFE3DC`), each a segmented plane: 28×40 segments at `low`, 48×64 at `high`. A vertex hook (`onBeforeCompile`) drives them with the uniforms `uOpen` (0 = closed across the arch, 1 = gathered to its side and pinched at a tie-back 1.3 m above the stage) and `uTime` (a slow sway). The fold depth grows as the panel gathers.
- While the drapes are closed, a back-light term in the fragment shader makes the fabric glow warm, as if daylight were coming through it. This fades as `uOpen` rises.
- A swag valance across the top stays in place.
- The medallion is a bevelled gold disc 0.32 m across, centred where the panels meet at a height of 2.1 m, wearing `sealTextures`.
- The opening sequence:
  1. The medallion presses in and glows (0–0.9 s).
  2. At 0.9 s it bursts into sparks through `world.burst`, and the two halves slide apart with the panels.
  3. The panels gather (0.9–3.0 s, overshooting slightly, then settling).
  4. Petals fall from the garland at 1.3 s.
  5. `throwFlowers()` runs at 1.6 s.
  6. The camera flies to the hero station from 2.0 s over 2.8 s.

- [ ] **Step 1: Write the checks:**
  - `gate`: open `/` and assert `state.phase === 'sealed'` and `gate.opened === false`. The `#gate` CSS variables `--sx` and `--sy` must fall within the viewport, and the medallion must be visible in the screenshot.
  - `opening`: click `#open-btn`, take screenshots at 0.5 s, 1.5 s and 3 s, and within 15 s assert `phase === 'journey'` and `gate.opened`.
  - `double-open`: click `#open-btn` twice 100 ms apart, then dispatch a wheel event, and assert the page reaches `journey` exactly once (count transitions through a `MutationObserver` on `body.classList`) with no errors.
  - `replay`: `arrive` at the last station, click `#replay-btn`, and assert the reloaded page is `sealed`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement `drapes.js` and wire `main.js` and the CSS.**
- [ ] **Step 4: Run `node tools/check.mjs gate opening double-open replay flat no-errors budget`.** Expected: PASS. Look through the opening screenshots.
- [ ] **Step 5: Commit:** `Blush drapes with Bismillah medallion as the gate`.

### Task 6: The clouds and the passage (`js/clouds.js`)

**Files:**
- Create: `js/clouds.js`
- Modify: `js/world.js` (build the clouds)
- Modify: `js/main.js` (station `via` waypoints)
- Modify: `tools/check.mjs` (add `passage`, `passage-back`)

**Interfaces:**
- Produces: `export function buildClouds({ scene, quality, sunDir: Vector3, passage: Vector3[] })` returns `{ update(t, dt, camera) }`. The clouds are:
  - a cloud sea: a large plane at `LAYOUT.cloudSeaY` with an fbm shader whose tops are lit warm white and whose undersides are blush-lilac
  - billboard puffs, all drawn by one `InstancedMesh`, with a canvas-drawn soft puff texture, placed:
    - along the `passage` points (a dense bank between z = −9 and z = −38)
    - around the garden's rim to hide its underside
    - in scattered banks on the horizon
  - puffs that fade as they come within 3 m of the camera, which limits overdraw on phones
  - in total ≤ 3 draw calls
- `main.js`: a station may carry `via: [{ cam: [x,y,z], look: [x,y,z] }, …]`. These points replace the automatic midpoint waypoint for the leg that leaves that station. The hero gets:
  `via: [{cam:[0,1.9,-3.4],look:[0,2.0,-9]}, {cam:[0,2.0,-9.6],look:[0,2.8,-20]}, {cam:[0,5.6,-20],look:[0,6,-32]}, {cam:[0,6.2,-31],look:[0,2.6,-47]}]`.
  `stationIndex` and the snapping must still map one swipe to one station: build the curve's parameter so that every station sits at an integer knot. Waypoints sit between them, with the hero leg spread across its `via` points.

- [ ] **Step 1: Write the checks.** `passage` (not reduced): from `?s=hero`, call `goTo(1)` and sample every 100 ms. Assert that `world.room.doorOpen` rises above 0.95 before the camera passes `z = LAYOUT.doors.z`, and that the camera stays inside `|x| < 1.0` while `z > LAYOUT.doors.z - 0.5` (it goes through the doorway, not the wall). Save 5 screenshots. `passage-back`: from `?s=invite`, call `goTo(0)`, and assert it arrives at the hero with `doorOpen === 0`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement `clouds.js` and the `via` support.**
- [ ] **Step 4: Run `node tools/check.mjs passage passage-back budget no-errors`.** Expected: PASS. Look at the passage screenshots: there should be soft clouds, with no hard quad edges.
- [ ] **Step 5: Commit:** `Through the French doors into the clouds`.

### Task 7: The heaven garden and the card stands (`js/garden.js`)

**Files:**
- Create: `js/garden.js`
- Modify: `js/world.js` (build the garden)
- Modify: `js/main.js` (final station positions)
- Modify: `js/cards.js` (`placeCards` swaps the hanging chains for gold easels: `stand: true`)
- Modify: `tools/check.mjs` (add `journey`, `fit`)

**Interfaces:**
- Consumes: `FlowerField` (Task 3), `mats.gold` and `mats.ivory`, `LAYOUT.garden`.
- Produces: `export function buildGarden({ scene, mats, flowers, quality, stations })` returns `{ update(t, dt, camera) }`. It builds:
  - the floating lawn island across `LAYOUT.garden`, sage green with a noise shader and a soft edge
  - a white aisle runner strewn with petals down x ∈ [−1.1, 1.1]
  - long banquet tables on both sides (|x| from 4 to 8.5) with white cloths, gold chiavari chairs (instanced) and rose centrepieces
  - bouquets on gold pedestals lining the aisle
  - an arch of roses behind each station that has `frame: 'arch'`
  - a great rose arch behind the dua
  - a white domed gazebo with columns around the final station (centre z = −122)
  - 3–5 small floating islands in the distance with blossom trees (instanced blossom clusters)
  - drifting petals (`Points`) and gold dust (`Points`)
- `cards.js`: a station with `stand: true` gets a gold easel (two front legs, a back leg and a ledge under the card). It is sized in `layout()` from `LAYOUT.garden.y` up to the card's bottom edge, which replaces the chains logic.
- The final `STATIONS` after the hero:
  - `invite`: `{ pos: [0, 2.45, -48], yaw: 0, dist: 4.3, fill: .86, fillH: .86, maxW: 2.6, stand: true, frame: 'arch' }`
  - `date`: `{ pos: [2.4, 2.2, -62], yaw: -0.28, dist: 4.3, fill: .88, fillH: .8, maxW: 3.0, stand: true, frame: 'arch' }`
  - `countdown`: `{ pos: [-2.4, 2.25, -76], yaw: 0.28, dist: 4.3, fill: .88, fillH: .6, maxW: 2.6, stand: true, frame: 'arch' }`
  - `venue`: `{ pos: [2.4, 2.4, -90], yaw: -0.28, dist: 4.3, fill: .86, fillH: .86, maxW: 2.6, stand: true, frame: 'arch' }`
  - `dua`: `{ pos: [0, 3.0, -104], yaw: 0, dist: 4.8, fill: .86, fillH: .7, maxW: 2.6 }`
  - `final`: `{ pos: [0, 2.4, -121], yaw: 0, dist: 5.0, fill: .86, fillH: .84, maxW: 2.9, stand: true }`
  - The builder may adjust these numbers if a screenshot shows a clash.

- [ ] **Step 1: Write the checks.** `journey` (reduced motion): `arrive` at every station in order. At each one, assert the section's `style.opacity === '1'` and that no other section has opacity above 0.05, and screenshot `station-<key>.png`. `fit`: for the viewports 390×844, 360×640, 375×667, 820×1180, 1440×900 and 1920×1080, at every station, assert the section's `getBoundingClientRect()` lies inside the viewport with an 8 px margin.
- [ ] **Step 2: Run them.** Expected: FAIL (the stations are still at their temporary positions and there is no garden).
- [ ] **Step 3: Implement `garden.js`, the easels and the stations.**
- [ ] **Step 4: Run `node tools/check.mjs journey fit budget passage no-errors`, then the same with `--desktop`.** Expected: PASS. Look at every station screenshot. Each card should be framed by flowers, readable, and not overlapped by geometry.
- [ ] **Step 5: Commit:** `Heaven garden on the clouds, cards on gold easels`.

### Task 8: Finishing touches, preview image and README

**Files:**
- Modify: `js/main.js` (the date-reveal celebration keeps fireworks and adds a petal burst from the nearest arch; exposure flashes as before)
- Modify: `css/style.css` (blush accents on the cards; hero and dua veils)
- Create: `assets/og-image.jpg` (1200×630, from the welcome view with the drapes open)
- Modify: `assets/favicon.svg` (blush and gold)
- Modify: `README.md` (describe the bride's version, its placeholders, how to run the checks, and the `SITE_URL` token)
- Modify: `tools/check.mjs` (add `date`, `veil`, `og`)

**Interfaces:**
- Produces: `node tools/check.mjs og` writes `assets/og-image.jpg` from a 1200×630 viewport at `?s=hero` (JPEG quality 85) and asserts the file's size is under 300 KB.

- [ ] **Step 1: Write the checks.** `date`: at the date station, click `.reveal-all` and assert `.st-date.revealed` and no errors. `veil`: assert the computed `background-image` of `.hero-veil` and `.dua-veil` is not `none` (each has a soft ivory radial veil, so text stays legible over bright clouds). `og`: as described above.
- [ ] **Step 2: Run them.** Expected: `date` passes (the behaviour is unchanged), while `veil` and `og` fail.
- [ ] **Step 3: Apply the finishing touches, generate the preview image, and update the README.**
- [ ] **Step 4: Run the full suite: `node tools/check.mjs` and `node tools/check.mjs --desktop`.** Expected: everything passes. `placeholders` lists `memory`, `compliments` and `phone`.
- [ ] **Step 5: Commit:** `Celebration, preview image, README`.

### Task 9: A grand, realistic arch room with royal chairs (spec amendment)

Run Task 9 and Task 10 before Task 8, because Task 8's preview image is taken from the new look.

**Files:**
- Create: `js/throne.js` (the royal chair)
- Create: `js/chandelier.js` (crystal chandeliers)
- Modify: `js/textures.js` (marble, panelled wall, coffered ceiling, tufted velvet)
- Modify: `js/room.js` (marble floor, panelled walls, pilasters, coffered ceiling, chandeliers, thrones, flower backdrop and sign mount above the chairs, fuller flowers, contact shadows, window light)
- Modify: `js/drapes.js` (a festoon curtain raised by a gold pull rope, replacing the parting drapes and the medallion; see the spec's second amendment)
- Modify: `tools/check.mjs` (`grand`)

**Interfaces:**
- Produces: `buildThrone({ quality }) → THREE.Group` named `throne`, about 1.75 m tall.
- Produces: `buildChandelier({ quality, tiers }) → THREE.Group` named `chandelier`.
- Produces: `room.signFrame = { pos: [x, y, z], maxW }`, the place on the flower backdrop where the welcome sign hangs. Task 10 puts the hero station there.

- [ ] **Step 1: Write `grand`.** At `?s=hero`:
  - the scene has 2 objects named `throne`, each at least 1.6 m tall, and at least 2 named `chandelier`
  - there is an object named `marble floor`
  - the screenshot `grand.png` is taken after the blooms
  - the budget at the hero station is still ≤ 40 calls and ≤ 300k triangles
- [ ] **Step 2: Run it.** Expected: FAIL (no thrones yet).
- [ ] **Step 3: Build the thrones, chandeliers, marble, panelling, ceiling, backdrop and drapes.**
- [ ] **Step 4: Run `grand budget gate opening passage passage-back no-errors`, on the phone and with `--desktop`.** Expected: PASS. Look at `gate.png`, `opening-*.png`, `grand.png` and `station-hero.png`: the room should read as a real, grand hall.
- [ ] **Step 5: Commit:** `A grand arch room with royal chairs`.

### Task 10: Rose-garden vellum cards and controls (spec amendment)

**Files:**
- Create: `js/vellum.js` (paints the watercolour corner roses and the paper grain once into canvases and exposes them as CSS custom properties)
- Modify: `index.html` (card markup, welcome sign, vine navigation, music button, next button, loader)
- Modify: `css/style.css` (the new look: palette variables, vellum cards, buttons, vine and rosebuds, loader, gate hint)
- Modify: `js/main.js` (hero station on `room.signFrame`; the rosebud navigation; remove the flower toss and butterflies)
- Modify: `js/florals.js` (removed; the flower toss becomes a 3D petal shower from `world.burst`)
- Modify: `js/cards.js` (scratch-foil colours: rose gold, not gold)
- Modify: `tools/check.mjs` (`look`)

**Interfaces:**
- Consumes: `room.signFrame` (Task 9).
- Produces: CSS custom properties `--rose-ink: #5C1F2E`, `--rose-gold: #B76E79`, `--vellum: #FDF1EE`, `--sage: #7E9471`. Every card uses them.

- [ ] **Step 1: Write `look`.** At every station, the card's text colours and its background must not use the groom's gold-brown inks (`#8B6A2E`, `#7A5A24`, `#6E5B45`, `#4B3A28`). The contrast of body text against the card's background must be at least 4.5:1, and headings at least 3:1. Each card has the painted corner roses (a computed `background-image` containing `url(`). The navigation buttons draw rosebuds. `.hero-veil` and `.butterfly` no longer exist.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Build the vellum look.**
- [ ] **Step 4: Run `look journey fit wording placeholders flat no-errors`, on the phone and with `--desktop`.** Expected: PASS. Look at every station screenshot: nothing should look like the groom's site.
- [ ] **Step 5: Commit:** `Rose-garden vellum cards and controls`.

## After the plan (needs the user)

- Fill in the song, the compliments and the memory line when the family sends them.
- Choose the link (new domain or free Vercel link), replace `https://SITE_URL/`, create the GitHub repository and Vercel project, and deploy. Each of these goes outside this machine, so ask before doing it.
- The user checks the site on a real phone, including from WhatsApp.
                                                                                                                                                                                                                                                                                                                                                                                                    
                                                                                                                                                                                                                                                                                                                                                                                                    6