# Bride's-side 3D invitation: design

Date: 20 December 2026
Status: waiting for approval

## Intent

Rumaisa Ali's family is inviting their own guests to the engagement (Mehfil-e-Mangni) of Rumaisa Ali and Mohammed Owaisuddin. The groom's family already has its invitation at www.owaisuddin-engagement.online: a 3D Mughal palace courtyard in ivory, maroon and gold. The bride's side wants an invitation of its own with a different look and a different song, with the wording reversed so that the bride comes first everywhere.

It is the same event: Thursday, 7 January 2027, 9:00 PM, Rhodium 7 Convention Hall, Pillar No. 245, Rajendra Nagar, Hyderabad.

Guests will mostly open the link on their phones from WhatsApp. It should feel artistic and fully 3D, and it has to be ready well before 7 January.

## The experience

Three places, one continuous camera journey:

1. **The arch room (opening).** Modelled on the reference photo the user supplied: a large round arch whose wide painted band has a maroon-and-black tile pattern on ivory. Inside the arch is a stage with a white carpet, two carved ivory-and-gold chairs with blush cushions, a low table holding gold trays, and a flower stand of peach roses and greenery on each side of the arch. Lamps glow on the walls on both sides. A garland of peach, ivory and blush roses runs across the top, and a tall glazed door (French doors) glows with daylight at the back. The walls are warm cream-gold and the floor is light wood.
   - **Gate:** the scene opens with the blush drapes drawn shut across the arch, with daylight glowing through the fabric. A gold medallion stamped with the Bismillah (﷽) holds the drapes together where they meet. "Tap to open" sits under it.
   - **Opening, on tap, scroll or swipe:** the medallion glows, the drapes sweep apart and tie back to the sides as in the photo, petals fall from the garland, a light toss of blush flowers crosses the screen, and the music starts. The camera eases in to the stage.
   - **Welcome card:** above the stage, in gold: "Welcome to / Mehfil-e-Mangni / of / Rumaisa Ali & Mohammed Owaisuddin".
2. **Into the clouds (passage).** On the first swipe the camera moves past the chairs, the French doors swing open, and the camera goes through into bright light. It then rises through soft clouds while light breaks through. This is the longest move in the journey, about 4–5 seconds.
3. **The heaven garden.** A garden floating on a sea of clouds in soft golden light, under a pastel sky of blush, gold and pale blue. It has lawns, long tables with white cloths, gold chairs and rose centrepieces, bouquets on pedestals everywhere, arches of roses, and drifting petals and gold dust. Smaller flowering islands float in the distance. Each remaining card stands in the garden, framed by flowers, for example on a gold easel under a rose arch, the way a wedding welcome sign is shown:
   Invitation → The date → Countdown → Venue → Dua → Best compliments.
   The last card stands at a focal point such as a white gazebo or a large floral arch at the end of the garden.

Moving through it works as it does on the groom's site: one scroll or swipe moves one station, plus arrow keys, the bead list on the right and the gold "next" chevron.

## Wording (bride first everywhere)

- Page title, link preview, calendar entry and share text: **Mehfil-e-Mangni of Rumaisa Ali**
- Welcome: Welcome to / Mehfil-e-Mangni / of / **Rumaisa Ali & Mohammed Owaisuddin**
- Invitation card (keeps the groom's arch-shaped card layout): ﷽ / With the blessings of Allah you are cordially invited to the / Engagement Ceremony / [memory line, see below] / **Rumaisa Ali** (B. Pharmacy), Daughter of Mr. & Mrs. Mohammed Asif Ali / with / **Mohammed Owaisuddin** (B.E. Mechanical Engineer), Son of Mr. & Mrs. Mohammed Nazeeruddin
- The date, countdown, venue and dua: the same text as the groom's site
- Last card: "Best compliments from" / [names and phone numbers, see below] / Save the date, Share invitation, Start again (back to the closed drapes)

### Still to come from the family (build with clearly marked placeholders)

1. **Song:** suggested "Kun Faya Kun" (A.R. Rahman, *Rockstar*), not yet confirmed. The section of the song that loops will be chosen once the song is known.
2. **Best compliments from:** names and phone numbers.
3. **In loving memory:** a person from the bride's family, or no line at all. If no line, the card must still look balanced without it.

## Look

- Colours, from the reference photo: blush pink, peach, ivory, warm gold and sage-green leaves, with maroon and black only in the arch's tile band. The sky is soft blush, gold and pale blue.
- It must look clearly different from the groom's ivory-and-maroon courtyard while staying in the same family of elegance.
- Typography: the groom's typefaces (Pinyon Script, Parisienne, Cormorant Garamond, EB Garamond, Markazi Text and Amiri for the Arabic) are kept, so the two invitations read as one event. The card paper is ivory with gold, using blush accents where the groom's cards use maroon.

## Goals

- A complete, artistic, fully 3D invitation built from the arch room, the cloud passage and the heaven garden, as described above.
- Bride-first wording everywhere.
- Everything the groom's site can do still works: scratching the tiles to reveal the date (with the celebration effect after it), the live countdown, the map with directions, save the date (Google Calendar and .ics), share, the music button, the "turn your phone upright" screen, the plain-page fallback for phones without WebGL, reduced-motion support, and the `?s=` / `?open=1` / `?flat` URL parameters.
- Smooth on a mid-range phone. The groom's last change was entirely about removing lag, so this matters to them.
- A new WhatsApp preview image (1200×630) taken from the welcome view with the drapes open.

## Non-goals

- Changing the groom's site in any way.
- RSVP, guest lists, or anything that needs a server.
- Using the reference photo itself. It carries a wedding company's watermark and belongs to someone else. The scene is modelled in 3D using the photo only as a guide.

## Anti-goals (a failure even if it technically works)

- It stutters or overheats a phone.
- It looks like the groom's site with new colours.
- It looks cheap or cartoonish: flat clip-art flowers, plastic-looking clouds, harsh colours.
- Card text is hard to read against a busy background.
- The music fails with no way for the guest to start it.

## Constraints

- A static site: plain HTML, CSS and ES modules with no build step, the same as the groom's site.
- three.js r187 and GSAP 3.15.1, both vendored, as on the groom's site. The renderer is WebGL, not WebGPU, because WebGPU is still missing on many older phones and the groom's shaders are WebGL.
- Everything is made in code (geometry, canvas textures, shaders), as on the groom's site. No downloaded 3D models or photos that would raise licence questions.
- Phone budget: start from the groom's figures at phone quality (about 21 draw calls and 200k triangles). Aim to stay under about 40 draw calls and 300k triangles at phone quality, mainly by drawing repeated flowers, chairs and tables as instanced meshes.
- Music plays through YouTube's player, which is kept out of sight, as on the groom's site. Phones may block sound until a tap, so the music button must stay obvious.
- The project lives in `C:\Users\hp\Desktop\Engagement-Bhabhi` as its own git repository, with its own GitHub repository and Vercel project. The groom's repository is not touched.
- Hosting: Vercel, the same as the groom's site, but the link is still to be decided (a new domain or a free Vercel link). The link preview tags need the final absolute URL, so they are filled in at deploy time.

## Approaches considered

1. **Copy the groom's site and replace its world (chosen).** Keep the engine that already works and has been tested on phones: station path and input handling, cards placed in 3D with CSS3DRenderer, the warm-up that loads everything before the journey starts, the music player, the scratch cards, countdown, map, calendar and share, the rotate screen and the flat fallback. Replace the courtyard (`world.js`) with the arch room, the cloud passage and the garden, replace the envelope (`envelope.js`) with the drapes, and restyle the cards and colours. This is the fastest way to a polished result, and the parts guests rely on are already proven.
2. **Build a new site from scratch.** Rejected: days of extra work, and features already tested on phones would have to be rebuilt and tested again, with 18 days left before the event.
3. **Rebuild on WebGPU (three.js WebGPURenderer).** Rejected: many guests' older phones don't have WebGPU, and the existing shaders are WebGL.

Opening, chosen by the user: **the drapes as the gate**. Also considered: a blush velvet ring box that opens (charming, but another separate object in front of the scene, like the envelope), and keeping the groom's envelope (too close to the groom's site).

## Decided

- The arch room → cloud passage → heaven garden journey, as described above.
- The drapes with the Bismillah medallion as the opening.
- Bride-first wording, as listed above.
- The same date, time, venue and dua.
- The same interactive features as the groom's site.
- Implementation built on a copy of the groom's site (approach 1) using WebGL.

## Left to the builder

- Exact geometry, proportions, camera path and timings.
- How the clouds are made, for example layered soft sprites, raymarched volumes, or noise-shaded meshes, as long as they look soft and stay within the phone budget.
- How the drapes move: a vertex-shader cloth (folds, sway, gathering) driven by GSAP is expected, but the method is the builder's call.
- The tile pattern on the arch band, worked out from the photo.
- Card frames and placement in the garden, and whether the French doors swing open or the camera passes through light.
- Whether the celebration after the date is revealed stays as fireworks over the clouds or becomes a burst of petals.
- How the files are split, and any new helpers.
- The placeholder style, as long as each placeholder is obvious and easy to find and replace.

## Checking

- Check in headless Chrome at 390×844 (phone) and 1440×900 (desktop): the closed drapes, the opening, every station, every card, the scratch tiles, the countdown, the map, save the date and share, start again, and `?flat`.
- Watch the frame time at phone quality, and keep it within budget before adding polish.
- What can't be checked here: how it feels on a real phone, and whether the music starts on a real iPhone. The user checks these on their own phone before sending the link.

## Amendment (20 December 2026): a look of its own

After seeing the first preview, the user said the welcome view and the cards looked like the groom's site, that the room did not look realistic, and that the chairs should look royal. Decided with the user:

- **Only the fonts and the wording (the data) are shared with the groom's site.** Every visual and interface element gets its own design. This replaces the earlier lines "the card paper is ivory with gold" (Look) and "restyle the cards" (approach 1). The engine stays.
- **Card style: rose-garden vellum** (chosen over "Mughal jharokha" and "pearl and satin"):
  - Cards are blush vellum: nearly opaque, so text stays readable over bright clouds.
  - Watercolour roses are painted in the card corners, and a rose-gold foil runs along the edge.
  - Card colours come from the bride's theme: blush vellum, deep rose-wine ink for text, rose gold for foil and rules, and sage for small accents. The groom's gold-brown ink is not used.
  - The navigation is a sage vine with rosebuds that open as each card is passed.
  - Buttons are rounded and rose-toned.
- **Welcome:** the names appear on a gold script sign with a flower backdrop above the royal chairs, like a real engagement stage. This replaces the floating names with a glow and a wreath.
- **The room is realistic and grand:**
  - a polished marble floor
  - panelled walls with gold mouldings
  - a coffered ceiling
  - crystal chandeliers
  - pilasters
  - deeper drapes with a satin sheen
  - fuller, mixed flowers
  - soft shadows
  - the glow of candles and the window
- **Royal chairs:** a pair of thrones, each with a carved gold frame, a tall crested back, tufted velvet, scrolled arms and curved legs.
- **Copied interface pieces to replace:**
  - the welcome glow and wreath
  - the butterflies
  - the card designs
  - the bead navigation
  - the music button
  - the double-chevron button
  - the loader
  - the 2D flowers flung across the screen

### Amendment (20 December 2026, later): a curtain raised by a rope

The user asked for the Bismillah medallion on the gate to be replaced by a rope that raises the curtain, as in a cinema hall. This replaces the Gate and Opening described above.

- **Gate:** one blush satin festoon curtain hangs across the arch, down to the floor, with daylight glowing through it. A twisted gold rope with a large tassel hangs at the right of the opening, from a pulley hidden behind the arch. "Pull the rope" sits beside the tassel.
- **Opening, on tap, scroll or swipe:** the rope is tugged down and springs back. The curtain rises on its cords: its hem lifts in scallops, and the cloth gathers into ruched swags under the arch's crown. Petals fall from the garland, the music starts, and the camera eases in to the stage.
- **After opening:** the curtain stays raised in its swags, and the rope stays at the side of the arch.
- **Bismillah:** it no longer appears on the gate. It stays on the loader and at the top of the invitation card.
- **No 3D:** the plain page shows the curtain with a gold rope and tassel drawn in CSS. Tapped, the curtain slides up out of sight.
