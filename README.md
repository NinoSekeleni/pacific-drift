# Pacific Drift

A real-time voyage from Point Nemo in the supplied wooden sailing rowboat. Row, sail, or drift towards land. The voyage stays in this browser and continues while you are away.

## Play on this Mac

Double-click `Play Pacific Drift.command`. It serves the included production build using Python 3 and opens the browser. Keep its terminal window open while playing. It uses the same local address each time so the voyage can persist. Source development does not need to be set up to play.

## Run

Use Node.js 20 or later:

```sh
npm ci
npm run dev
npm test
npm run build
```

The production site is written to `dist/`. The included GitHub Actions workflow builds and deploys GitHub Pages when pushed to `main` in NinoSekeleni/pacific-drift. Live site: https://ninosekeleni.github.io/pacific-drift/.

## Controls

Controls depend on what you are doing, and each key has one meaning in each mode:

- **Rowboat (seated):** W row; A/D steer; E sail; G take the fishing rod.
- **Launch, on deck:** WASD walk (Shift for a brisk pace); drag to look; E beside the wheel takes the helm; G fishes from the open deck; F inspects the item under the pointer.
- **Launch, at the helm:** W/S open or close the throttle (it stops at neutral before going astern); X neutral; A/D steer; E stands up. Leaving the helm puts the engine in neutral, so walking never steers or drives the boat.
- **Fishing (either boat):** hold Space to wind up and release to cast; Space strikes when the float dives; hold Space to reel and release to ease the line; Q reels in; G or Escape puts the rod away.
- **Everywhere:** V view; L lantern; R radio; C star chart; N map; K catch journal; J ship's log; M sound; H controls; I equipment. Escape closes the open dialog or panel first, then ends the current interaction (rod, helm), then pauses.

Utility panels (boat tools, view, weather, map, controls) open one at a time in a drawer under the top-right bar; on phones and short windows the same panels open in a bottom sheet (a side sheet in landscape) over a scrim. The ship's log, catch journal and catch card are modal dialogs that return focus to whatever opened them. On touch screens the bottom controls change with the mode: steering and Row in the rowboat, a direction pad and Use on the launch's deck, throttle and Neutral at the helm, and the cast/reel button while fishing.

- **On a beach:** E step ashore; WASD walk (Shift for a brisk pace); E uses what is beside you (the boat, the fire ring, a shell); B puts to sea again from aboard.

## Landfall, long absences and backups

Reaching land no longer ends the voyage. Within 2.6 km of a coast `shore.js` builds a 520 m patch of detailed ground around the nearest real coastline: reef and lagoon in the tropics or a shelving bottom elsewhere, beach, dunes, plants, driftwood and a fire ring. `shore-shape.js` holds the height and surf functions, used alike by the mesh, the sea shader, the hull and the walker. The keel touches where the drawn seabed is shallower than the boat's draft, always just seaward of the Natural Earth outline. `ashore.js` runs the arrival: step ashore, walk, chart, relaunch. Landings are kept in `voyage.landings` and marked on the chart. A voyage saved at landfall by an earlier version reopens on the beach.

An unattended boat heaves to within 1.8 km of a coast (`voyage.holding`) so the player always makes the landing. Offline replay consults coastlines only when one could be in reach, and runs in short slices at startup while the missed track is drawn.

Saves keep a second copy, refreshed every six voyage hours, used if the main save is damaged. **Back up or restore a voyage** (home screen, or Boat panel) writes a complete file, or a link that carries the voyage in its address. Neither is uploaded.

Drawing resolution adapts to the device. The voyage tools fade after seven quiet seconds and return with a pointer near the top, a tap, Tab, or a panel key.

## Equipment and close-up inspection

The backpack now faces the opposite way. Owner-supplied binoculars and Sony Walkman sit at physical scale beside the radio and lantern. Hovering highlights the exact item. Click to inspect; drag an item aboard to move it within the hull. Valid placements are saved with the voyage, and the GPS holder follows its tablet. Use **Inspect / I** or **F** on an item hint as alternatives. In inspection, drag to turn and scroll/pinch to zoom; secondary actions stay under Options. **Put down / Escape** returns to the same voyage. The studio inspection light is independent of current weather; clones leave the boat's materials and placement intact.

- Radio and Spotify keep playing when an item is put down. A now-playing chip reopens the active device.
- Radio: the existing live directory, tuning dial, search, country selection, volume and power. World radio and Spotify share one active audio source.
- Walkman: the existing Spotify track/playlist/album embed, now shown with the supplied model. The original LCD surface displays connection, confirmed playback and elapsed time using Spotify IFrame API events. It never claims playback based only on a play request. Playback starts with Spotify’s own Play control after the player loads; opening an object does not force an early playback request. Spotify manages sign-in and preview/full playback; no OAuth token or new Spotify developer app is required.
- Anbernic: Pocket Garden plus local `.gb`, `.gbc`, `.gba` and `.nes` files (64 MB limit). The selected file stays in the browser. EmulatorJS 4.2.3 loads from its official CDN only on file selection. Fullscreen and the 3D display share the same running session. Z/X, arrows, Enter and right Shift operate the fullscreen player, with touch buttons available. Reopening after putting it down retains the loaded session; refresh requires selecting the local file again.
- Lantern: the inspection switch changes the actual saved onboard lantern state.
- Backpack: pack or take out the small radio, binoculars and Walkman. Packed items leave the bench and remain available through the bag/equipment tray. This is saved with the voyage; the static source model does not have a working zipper animation.
- Binoculars: **Look through** magnifies the actual world 3–8× using the camera projection, with round lens apertures. Drag/arrow keys scan the view; wheel or slider adjusts magnification. **Lower / Escape** restores the 68-degree camera and releases movement controls. No photographic placeholder view is used.

Asset conversion: `tools/prep-inspection-assets.mjs`, with a path to extracted `binoculars/` and `walkman/` directories. No supplied scripts, Blender files or archive instructions are executed. Provenance and measured dimensions are in `public/data/boat-gear.json`.

## Voyage and navigation

A plotted GPS passage is also shown on the HUD and mini chart, including destination, next waypoint, course, remaining distance, cross-track distance and ETA when making progress.

Voyages use browser localStorage, with one-minute offline replay of the same weather and movement simulation. Sailing holds the heading; lowering the sail allows wind and current drift. Returning players see elapsed time and distance. Daily log entries are also written during replay. Navigator mode plots a dead-reckoned estimate; true and estimated tracks appear together at landfall.

Natural weather journey is the default for new settings; an existing saved mode is retained. Regional calm spells, building wind, rain, storms, clearing, fog and warmer-climate heat blend gradually over several minutes. Swell changes more slowly than wind. Journey weather is simulated and the sky follows real geographic time. The studio can preview this sequence at 20× speed, and has independent severe-storm, fog, visibility and heat/glare controls.

Live conditions remains available. The boat's coordinates request Open-Meteo atmospheric and marine model estimates every 15 minutes (or after 20 km of movement). Wind drives sailing and leeway as well as the scene and sound. Wind waves and swell use forecast significant heights, directions and periods; the same Gerstner bank drives rendering and buoyancy. These are model estimates, not observations from a sensor beside the boat. Currents remain simulated.

Sun, moon, phase and star orientation use actual UTC and the boat's location. The HUD clock is UTC. Clear dark skies show stars; daylight/twilight and clouds affect visibility. The moon appears only above the horizon. Cloud-free settings no longer leave residual volume/cirrus clouds.

Open **Live conditions** below the wordmark for cloud/wind/sea values, moon visibility, source timestamps and the mode switch. The optional **Experience** mode uses the player's local clock and simulated weather. It is labelled separately and can also be selected under How to play. Environment Studio keeps independent time/weather controls and never requests live data.

Each feed fails independently: a recent cached forecast is labelled cached; after six hours, outside its timeline, or more than 40 km from its location, simulation takes over and is labelled simulated. Offline voyage catch-up uses available matching forecast hours; other periods use the deterministic climate/lows/squall simulation. No present-day forecast is projected backwards over an old voyage gap. Cached forecasts and mode preference stay in this browser. There is no server account or player geolocation request.

Weather data: [Open-Meteo](https://open-meteo.com/) and ECMWF, DWD, NOAA and Météo-France model providers, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Atmospheric API documentation](https://open-meteo.com/en/docs) / [marine API documentation](https://open-meteo.com/en/docs/marine-weather-api). The free API is for non-commercial use; a commercial release needs an appropriate provider plan.

Coastlines come from Natural Earth. The star catalogue and constellation data come from d3-celestial. Selected Ultra-Water foam shading is adapted under its supplied MIT licence; the archive's FFT/island/underwater renderer is not a replacement for this game's ocean. See `public/data/marine-assets.json` and shipped licence notices.

World Radio uses Radio Browser mirrors with clear worldwide reception, country/genre/name search, home-country pinning, shuffle, tuning and volume. Only HTTPS streams are offered; HLS support depends on the browser. Spotify defaults to the owner's playlist; the embed controls account access and preview availability.

## Visual QA

`?debug` uses a separate voyage key. It never overwrites the normal voyage.

- `?debug&qa&time=2026-10-28T10:00:00Z` shows sea presets and seat/port/starboard/bow/stern views.
- `?debug&sea=26&time=2026-10-28T10:00:00Z` starts a severe sea for inspection.
- `?debug&sea=3&time=2026-10-29T08:00:00Z` checks night lighting at Point Nemo. Debug timestamps are absolute UTC and use simulated weather; browser timezone does not change them.
- `at=<latitude>,<longitude>`, `heading=<degrees>` and `view=<x>,<y>,<z>` are also available in debug mode.

The water exclusion uses a single-frame hull transform, dense crest support, a lower-only crest limit, the depth-only opening lid, and a fragment mask in actual canoe-local coordinates. A cedar backing shell covers small mesh holes. The lantern stands on the central yoke, with model-surface probing beside the hole and a safe yoke fallback.

## Credits

Supplied Magnific canoe and lantern assets. Natural Earth geography (public domain). d3-celestial star data (BSD). Radio directory by Radio Browser. Spotify player by Spotify.

## Verification for this handoff

- Production build passes; automated regression checks pass.
- Visually inspected dry interior from the seat and outside in calm water, 9 m/s moderate wind and 26 m/s storm wind (6.5 m wind sea plus swell), including bow/stern views.
- Confirmed the loaded lantern base is at canoe-local (0, 0.184, -0.040) metres, on the yoke; verified automatic illumination at local 23:00.
- Inspected the 390 × 844 layout with all navigation and paddle controls visible and separated.
- South Africa was pinned under Your country. Searching South Africa returned local stations; Ukhozi FM reached On air.
- Spotify loaded Nino's XP at the required playlist ID and played a preview. Full-track access depends on the visitor's Spotify account.
- Browser return replay reported 10 hours 57 minutes away and 11.3 km travelled; position and nearest-land distance changed accordingly.
- Real Pitcairn Island triggered landfall with the track chart and logbook accessible.
- Regression coverage includes nonzero boat coordinates, rough water, exact inverse transforms, long-frame recovery, sailing/drifting replay, deterministic weather, separate storage and daily offline logs.

Physical phone tilt, every possible camera/wave combination, and full-track Spotify account playback have not been independently verified. GitHub publishing requires repository write access; this project has no authenticated GitHub remote in this workspace.

## Realism pass — 28 October 2026

This version adds a Magnific albatross, a revised night sky, flowing blue bioluminescence, refractive rain beads on the view, rain impacts and spray on canoe surfaces, and wet cedar shading.

The albatross is a Magnific/Tripo H3.1 asset generated in the owner's account after approval for 580 credits, then separately approved for download. It is optimized to roughly 27K triangles with 1024px WebP textures. Outer wings were extended to a span-to-length ratio of about 2.5. It glides, banks and flexes its wings above the sampled sea surface. A first offshore encounter can occur after 90–180 seconds of active daytime play in the southern Pacific, then encounters are separated by 15–40 minutes. Existing near-shore birds remain.

Stars have sharper cores, brighter exposure, restrained twinkle and gradual night-vision adaptation. Moonlight and clouds still affect visibility. The Milky Way is more visible when its real orientation places it in view. Bioluminescence follows paddle and hull disturbance as soft blue ribbons that decay, with small highlights filtered to avoid subpixel noise. Spray now fades smoothly and only a small fraction of drops glow faintly.

The soundscape originally used six Magnific clips selected and downloaded with the owner. Details and approval records are in `public/data/soundscape.json`. Calm conditions have no continuous synthetic sea/wind floor. The mix separates hull laps, soft/heavy rain, wind and delayed thunder. The unsuitable paddle/drip mapping has since been removed. Close effects have stereo placement and cooldowns. Long loops are joined with a crossfade, and weather layers fade rather than switching abruptly. Some clips in Magnific's catalogue may be generated; field-recording provenance has not been independently established. The additional owner-downloaded rain clips are now available in the environment studio.

No additional third-party visual assets were introduced: the new imported model and audio are from Magnific; stars and water/rain effects are rendered procedurally using the existing data and geometry.

Phones also have a Sound button for muting or restoring the environment without a keyboard.

The development-only `?debug&qa` panel now includes Sky, Paddle 12 seconds, Lens spray, Albatross preview and Bird detail. The panel is absent in normal play. All debug voyages still use separate storage.

Validation: production build and regression tests pass, including calm sound levels, approved audio paths, playback segment ranges, bird triangle count and wing proportions. Browser QA checks the bird in flight, shader compilation, dry canoe interior, raindrops and the 390 × 844 control layout. Real phone orientation and listening on different speaker/headphone systems still need owner review.

If the launcher says another copy is running, close the previous game's terminal window before starting this updated copy. Keep the same browser and local address to retain that local voyage.

## Environment studio — feedback revision

Open `Environment Studio.command` to launch a separate preview mode on the usual local address, or use the Environment studio link in the game. The studio has its own storage key and starts a fresh preview voyage, so it cannot overwrite the game voyage. Return to the original game launcher/address to continue the existing voyage.

Six presets (Still water, Sea breeze, Light rain, Storm, Sunset, Clear night) plus independent sliders for wind, swell, rain, cloud cover, darkness and time. Toggle bioluminescence, albatross and whale encounters, change camera position, trigger a bird pass, paddle, screen splash, lantern or lightning/thunder. Weather changes blend over a few seconds.

All thirteen approved Magnific clips are included and individually playable. Automatic mode selects a single rain bed: soft rain in light conditions, pouring rain in heavier showers, intense thunderstorm in strong storm winds, or the day/night storm clip otherwise. Only one rain recording is audible at a time. Select any of the five rain recordings as the rain layer; the other environmental layers can be muted separately. Auditioning fades the ambient loops out until the clip finishes or Stop clip is pressed. The branch-rustling clip 276 is for audition only and is excluded from offshore ambience. No new download was made for these four additional rain clips. The paddle clip and humpback downloads received separate user approval. The whale generation inadvertently started for 580 credits before approval; this was disclosed to the user, and no further generation was initiated.

The incorrect drip-as-paddle sound was removed. Strokes now use the separately approved two-second Magnific clip 3021, trimmed to 1.1 seconds around its splash with a restrained gain. The generated Magnific humpback has been approved for download, optimized and added: it surfaces and dives at a distance, emits a breath plume and surface ring, and flexes its tail. Studio includes a Whale encounters switch and Preview whale button. In normal daytime play, the first encounter may occur after 3–7 minutes in suitable conditions, then every 20–45 minutes. No whale sound recording is bundled.

Feedback notes persist locally. Save feedback exports the current conditions, selected rain clip, layer switches and notes as JSON for sharing. Notes are never sent automatically.

## Night sky, sea ambience and fronts — current atmosphere pass

The compass is at the lower right in the game and studio. On phones the paddle is centered and the steering buttons stay left, keeping all three controls apart. The studio panel opens above the view on phones so the compass remains visible.

The moon now uses phase-lit procedural basalt plains, filtered crater relief, impact rays, earthshine and a tighter halo. Its terrain is an artistic procedural approximation, not an imported photographic map. Stars have brighter, stable pixel cores, cloud and moon-disc occlusion, and a stronger Milky Way. Shooting stars are brief, occasional events in clear night conditions; the studio has an immediate preview. Inspect moon chooses an hour when the real moon is high at night and uses a closer field of view; choosing another view or preset restores the normal field of view.

Glowing plankton follows hull contact, paddle ripples, the wake and breaking crests. It is stronger and uses smooth blue-cyan filaments with filtered highlights. It responds to darkness and movement, rather than lighting the whole sea uniformly. The studio has Star brightness and Plankton glow controls and a Preview glowing water button that sets night, extinguishes the lantern and paddles briefly. Normal play uses the stronger default glow without altering saved voyage conditions.

Distant shelf-cloud banks and irregular rain shafts approach from upwind in unsettled weather. The studio's Approaching front preview runs a two-minute sequence: approaching bank, growing wind/cloud, arriving rain, then clearing. The front geometry dissolves into the existing cloud/rain system before reaching the camera. Natural front visuals follow the existing weather and do not change the saved sailing physics. Feedback exports include the effective weather and current front progression, as well as the chosen controls.

Sound now separates Ocean ambience, Passing waves and Close water. Magnific 3643 (Small Fishing Boat Rocking, water movement/light creaks) supplies the quiet ambient layer. Magnific 2995 (Furious ocean waves) is silent through roughly 1.3 m wave height and fades up in rough seas. Both downloads were separately approved. Close laps remain sparse and spatial. Quiet source files receive bounded loudness compensation; dedicated ocean/wave loops replace the old repeated tiny-splash loop. Slow unequal envelopes reduce obvious looping. No generated environmental noise bed is used; the lantern/radio retain their own quiet device sounds. Embedded storm thunder does not stack with separate thunder effects. The clips are short Magnific catalogue assets, and field-recording provenance is not claimed.

Verification covers production build, the voyage/asset regression suite, recording levels and sea-state gates, front lifecycle/envelope tests, browser shader compilation, studio controls and desktop/phone layout. Listening on the owner's speakers/headphones remains the final quality judgment.

## Materials, fabric, paddle and screen-water refinement

Screen splashes now contain larger refractive beads, stronger meniscus/specular contrast, a brief water-sheet distortion and longer wet smears. Rain and spray remain temporary and the view dries afterward. The studio's Screen water slider changes strength, and Splash on screen triggers a burst.

Stars are compact and nearly neutral white rather than saturated coloured sprites. The default apparent lunar size is increased by 50%, with an independent Moon size slider. The moon uses the separately approved Magnific/Wirestock photograph, asset 24910085, with grayscale rendering and simulated phase illumination. Original photograph is preserved in `public/textures/magnific/moon-24910085.jpg`; runtime bitmap downsampling limits GPU memory. Credit: Wirestock via Magnific, https://www.magnific.com/free-photo/closeup-big-moon-its-full-phase-with-craters-visible-its-edges_24910085.htm . This is a sampled photographic disc, not a fully mapped lunar globe. Approval/source details are in `public/data/visual-assets.json`.

The sail keeps its mast at full size. Its cloth actually hoists and gathers at the boom, with attached edges fixed and pressure ripples concentrated toward the free edge. UV-mapped woven canvas, fine thread relief, small-scale roughness and fabric bump replace the previous plain translucent surface. Raise / lower sail is now directly accessible in the studio.

The paddle is a carved beavertail shape with a tapered blade, oval shaft and shaped palm grip. Grain and restrained wood roughness/bump are generated locally; imported canoe texture atlases remain intact. Motion separates preparation, catch, power, exit, feathered recovery and parking. Releasing the paddle finishes the committed stroke rather than hiding it mid-pull, and catch audio/splashes trigger once per stroke.

The seated camera filters angular motion and limits body-relative vertical displacement while the hull continues to follow the actual waves. This keeps the sea/boat masking and buoyancy unchanged. Heavy-sea camera behavior and paddle/cloth lifecycle checks are in `tests/canoe-animation.mjs`.

Water adds broken wake-foam memory, decaying crest foam and wind-aligned small waves/streaks. Blue plankton light follows curling disturbance filaments rather than a solid field of blue. Spray has varied shapes/lifetimes and lands on the sampled moving sea, creating a bounded number of small impact ripples. The already approved thirteen-clip soundscape is retained.

Additional checks: `tests/lens-rain.mjs`, `tests/surface-materials.mjs`, `tests/canoe-animation.mjs`, `tests/water-effects.mjs`. Browser QA verifies the raised cloth, parked paddle, screen splash visibility, photographic moon and shader compilation.

## Screen-water correction

The oversized, dark-rimmed bubble effect has been replaced. A splash briefly creates irregular soft-edged water films with localized defocus and small flowing highlights, then leaves fine running drops. Bead radius is capped to avoid large glass spheres. The full-screen sine-wave warp and black meniscus rings are removed. Screen water still controls strength, and Splash on screen previews it directly. The focused lens test verifies films, bounded fine droplets and complete drying.

## Complete paddle interaction

The paddle now has reachable seated proportions, with gloved hands and sleeves following its actual palm and shaft grips. The arms use fixed lengths with bounded shoulder movement. Continuous strokes retain their side; releasing W finishes the stroke and parks the paddle nearby.

Catch, pull and exit sample the moving water at the blade. Only an immersed power stroke contributes forward drive, using a short push followed by hull coasting during recovery. A repeated normal cadence settles near 1.48 m/s in the flat-water simulation check. Entry sound, a small catch splash, a short disturbance trail and quiet exit droplets follow those contact events; a blade in the air produces none of them. Slow motion also scales drive to prevent a prolonged power pose from producing extra propulsion.

Open Environment Studio and use **Paddle study** to preview one stroke, choose left or right, repeat for six seconds, show/hide hands, or slow the sequence to 30% speed. The status identifies the current phase and water contact. These review settings remain separate from the saved voyage. Hands are locally modelled sailing gloves, not an imported photorealistic human asset. Existing approved Magnific paddle and droplet recordings are reused.

Focused checks: `tests/paddler-hands.mjs`, `tests/paddler-projection.mjs`, `tests/paddle-feedback.mjs`, `tests/paddle-propulsion.mjs` and the expanded `tests/canoe-animation.mjs` cover both-side reach, actual camera framing, exact grip attachment, fixed arm lengths, actual-water contact, one-action previews, dry recovery, sustained cadence, coasting and contact-only force/audio/water responses. Desktop visual checks cover both stroke sides; the 390 × 844 studio layout was also inspected. All twelve test scripts and the production build pass.


## Supplied sailing rowboat replacement

The active boat is now the owner-supplied `rowing-boat.zip` FBX, converted to a 2 MB GLB with 2K base colour/normal maps and packed roughness/metallic maps. Its original hull proportions, painted interior, mast, rigging, boom, sail, rudder and oars are preserved. The earlier canoe sections above describe the previous handoff. The normal voyage storage remains compatible.

Two supplied oars replace the single paddle. Hold W or the phone Row button; release to finish the committed stroke and return the oars to their supplied stowed positions. The forward-facing viewpoint uses push rowing: the handles extend while the immersed blades sweep aft. Both hands follow the actual oar grips with fixed arm lengths. The blades feather during recovery, and contact drives the existing approved splash/droplet audio, water disturbance and propulsion.

The seated viewpoint, lantern bench position, rain-hit footprint, wider buoyancy samples and roll response are adjusted for the boat. A measured 65-point hull profile and depth lid replace the narrow canoe outline. The original cloth and lacing gather along the boom when lowered; the original mast stays fixed. Cloth motion is restrained, with attached shape retained while raised.

Environment Studio now has **Rowing study**, **Row once**, repeat and slow-motion controls, plus **Look at oars** under View & encounters. Source/approval details are in `public/data/rowing-boat.json`. No external assets or downloads were used for this replacement.

`tests/rowing-boat.mjs` checks the actual imported geometry, PBR textures, measured hull profile, reachable paired grips, one catch/exit per oar, dry-blade suppression, propulsion, lowered/raised cloth and fixed mast. To reconvert, extract the original archive and run `node tools/prep-rowboat.mjs /absolute/path/to/extracted/archive` from the project directory.

Replacement verification: all thirteen test scripts and the production build pass. The imported-boat test includes the browser’s interleaved vertex layout. Raised/lowered cloth, both oars, calm/rough sea fit and the phone studio layout were visually checked in the production build.


## Rain study — 29 October 2026

Rain now uses three layers of tapered, camera-facing drops at different depths. Drops retain world positions as the viewpoint moves, follow wind and gravity, and respect scene depth. A separate patchy distant rain veil reduces far contrast. Dry weather stops the particle work.

Fine droplets on the view use local refraction and small highlights. They can cling, merge into larger drops, then accelerate downward with narrow trails. Radius remains bounded to avoid glass-bubble shapes. Rain droplets can be disabled independently of wave spray; Clear the view removes both rain and spray water immediately. External review cameras bypass the wet-view overlay. The existing brief, irregular spray films remain available.

Near-sea impacts follow sampled wave height and slope and exclude the measured boat interior. Boat impacts are raycast onto the actual planks/benches and align to the hit surface. Both pools are instanced and bounded. Fine water shading now uses short-lived, distance-filtered wavelets instead of fast sliding rain noise. Existing wet timber drying and approved rain recordings remain in place. No new asset downloads were needed.

Open **Environment Studio → Rain study**. **Rain on calm water** and **Windy rain** make comparison easier. Toggle Falling drops, Distant rain veil, Rain on the view, Rain on the sea and Rain on the boat separately. Density, view-droplet amount and surface-impact amount have independent controls. Feedback exports include these settings and active layer counts. Sound follows the selected weather and keeps its own controls below.

`tests/rain-experience.mjs` checks world-space movement, depth-layer counts, independent toggles, dry-weather work suppression, origin changes, wave-following rings, interior exclusion, actual bench hits, droplet merging/runoff, spray separation and clear/external views. `tests/lens-rain.mjs` still checks bounded droplets, transient films and complete drying.

Rain verification: all fourteen test scripts and the production build pass. The final production scene was checked with independent rain toggles, clear/spray actions, and desktop/390 × 844 layouts; no browser rendering errors were reported.


## Boat colour and white sail correction — 29 October 2026

The earlier FBX conversion copied bottom-left UV coordinates into glTF without reversing V. That caused the sail to sample brown wood and some wooden parts to sample the white fabric atlas region. Conversion now reverses V for all material maps, preserving the supplied atlas colours, normal detail, roughness and metallic assignments.

The boat uses explicit sRGB texture decoding/display encoding inside the existing atmosphere pipeline. The sail has a separate matte, non-metallic cloth material with restrained sunlight transmission on its back face. Its wet roughness stays high, and it has no emissive glow. Timber retains its supplied textures and wet response.

The imported-boat regression samples the actual runtime texture through the sail UVs to require predominantly white cloth and reject wood colours. It also checks material separation and colour-space assignments. The production daylight preview was visually checked with no shader errors. This build includes the Rain study improvements.


## Storm-water correction — 29 October 2026

Fine storm chop now grows with wind independently of rain, including when the rain layer is disabled. Calm rain retains its small filtered wavelets. Foam follows compressed wind-wave ridges with smaller broken patches and a weak fading remnant; broad swell height no longer paints whole wave faces white. The distant rain veil starts farther away and has lower opacity. Wave amplitudes/directions, sampled water heights and boat buoyancy are retained.

`tests/storm-water.mjs` verifies wind-driven detail in dry and wet gales, calm-rain isolation, bounded wind response and unchanged physical wave parameters. For repeatable visual comparison, `?environment&waveAt=42&time=2026-10-29T14:00:00Z` holds the water phase and rendered boat position in Environment Studio only; normal voyages continue to animate normally. The final storm was also checked with moving waves and all rain layers enabled.

Storm verification: all fifteen test scripts and the production build pass. Before/after water was compared at the same held wave phase and weather; moving storm waves and calm rain were also inspected with no rendering errors.


## Downloaded texture update — 29 October 2026

The current build uses the supplied Water 002 normal/roughness maps, Poly Haven linen normals, ambientCG Fabric030 and Rope001 detail, and Poly Haven lacquered wood microdetail. The boat's authored colour/normal/metallic-roughness atlas is retained. Rest-pose detail coordinates are captured before sail/oar deformation. Both linen and canvas weave can be compared on the existing white sail.

Ultra-Water is selectively adapted under its MIT licence: a 512px tileable foam bake, two-phase foam advection and derivative-based highlight filtering. The existing Gerstner surface, physical wave sampler, hull exclusion, storm chop, wake and bioluminescence remain the foundation. Its Three 0.186 renderer, FFT simulation, island/shore systems and underwater pipeline were not imported or installed. The complete supplied copyright and third-party notices ship under `public/textures/licenses/`.

A small sky-only cubemap is captured from the game's own atmosphere, decoded to linear light, and filtered with Three PMREM for restrained boat environment lighting. It updates at a controlled cadence and uses a smaller probe on touch devices. Static 4K HDRIs remain lighting references in Downloads rather than replacing dynamic weather/time.

The supplied NASA LROC colour map is converted to a 2K cylindrical map and sampled on the lunar hemisphere before phase lighting. Credit: NASA’s Scientific Visualization Studio. Its orientation is fixed north-up; libration is not simulated. NASA media-use conditions and source credit are recorded in the visual-asset manifest. The earlier approved Magnific photo remains a selectable fallback/comparison.

Environment studio → Surface detail provides independent Water texture detail, Boat & fabric detail and Foam texture detail controls. Zero restores the corresponding original surface detail. Disable Filter water highlights and Sky reflections on the boat for comparison; Lunar survey surface switches between the new map and earlier photograph. Sail weave offers linen/canvas. Inspect moon temporarily hides foreground geometry so the mast cannot obscure the inspected disc. Other view buttons restore the boat normally.

`public/data/marine-assets.json` records exact derivative hashes, original sources, licensing, active/prepared status and exclusions. Metal030 is converted but inactive; using generic metal over the mixed fittings atlas would change unrelated materials. Weathered planks and stock rope/rain photographs were not applied. The inspected splash sample has stylised blue shading/dark outlines and was left out. The Terrain3D repository does not contain the separate discussion rain-ripple atlas; it was not imported. No Magnific installer was run and no new content was downloaded or generated.

Runtime normal maps are resized, renormalized and kept in data colour space. The linen roughness EXR uses a single-channel DWA variant unsupported by this project's r169 decoder; neutral Fabric030 roughness is deliberately paired with its linen normal. Original high-resolution files remain untouched in Downloads. `tools/prep-marine-textures.mjs` reproduces the selected conversions from an explicitly supplied extracted-image directory; it performs no network access.


## Earth-to-boat arrival — 29 October 2026

The first Begin/Return action after opening the normal game now plays an 11.6-second geographic arrival: Earth overview, South Pacific location, open-ocean approach, then descent into the actual rowing seat. The globe uses bundled Natural Earth coastlines, a generated cartographic texture, geographic labels and a location marker. No satellite API, new downloads or external map service are used. The final camera interpolates into the normal seat position/orientation with zero endpoint velocity. The sky, weather and boat remain the existing live scene.

Skip to boat, Escape, Enter or Space finishes immediately. The journey plays once per page load and again for a new voyage; pausing/resuming does not repeat it. The first descent enables drag-to-look without requiring pointer lock from an automatic callback. Reduced-motion preferences bypass the moving arrival. The ocean ambience fades in during descent while respecting the sound mute state. Temporary globe geometry, texture, render target and materials are disposed at completion/skip. Resize updates the arrival target and camera aspect.

New voyages target Point Nemo; returning voyages target their saved position. Navigator mode targets and labels the dead-reckoned estimate so the opening does not expose a hidden true position. Simulation and the existing storage keys remain unchanged. QA uses only debug/studio storage. The testing URL `?debug&arrivalAt=9` freezes the arrival at nine seconds after Begin; omit `arrivalAt` for normal playback. The normal release link does not freeze the sequence.

Environment Studio → View & encounters → Replay arrival from Earth previews the full opening using the current review world and returns to its previous playback state. Studio entry itself remains immediate.

The game sequence is: choose ordinary or Navigator mode; arrive at the boat; row/steer/sail/drift; use compass/radio/sky/map/log; experience changing ocean weather and wildlife; save and return with offline catch-up; reach real coastline and inspect the voyage chart. Studio is separate from a saved voyage.

Studio presets: Still water (0 m/s wind, 0.08 m swell, midday); Sea breeze (6 m/s, 0.7 m, afternoon); Light rain (3 m/s, 0.4 m, overcast); Rain on calm water (2 m/s, 0.15 m, heavy rain); Windy rain (10 m/s, 0.8 m); Storm (24 m/s, 4.5 m, heavy rain/dark clouds); Sunset (3 m/s, 0.4 m); Clear night (1 m/s, 0.2 m). Swell values are preset inputs, not total combined sea height. Natural weather is simulated. Independent controls cover wind, swell, rain, cloud/darkness, time, fronts, sea/boat/lens rain, wildlife, sky/glow, surface detail and sound layers.

Arrival validation: all 17 test scripts and the production build passed. Browser checks covered the full automatic descent, click/Escape skip, pause/immediate resume, Navigator estimate labelling, and production Studio replay/return. No shader warnings/errors were observed. Physical mobile-device frame rate has not been measured.


## Boat gear, quiet home and story arrival — 29 October 2026

The owner-supplied backpack and handheld radio now travel with the wooden boat. The backpack is 56 cm high, 33.2 cm wide and 45.4 cm deep. The radio is 28 cm including its antenna, approximately 7.3 cm wide and 4.5 cm deep, and lies face-up on the starboard bench. The pack rests on the port bench. Both positions sample the real boat surfaces, preserve a 3 mm separation, stay inside the hull and avoid the rowing seat/rowlocks. Clicking the radio opens the existing radio interface; keyboard R still works. The radio is a visual handheld prop for the existing game radio, without a new transmission/range simulation. A backpack inventory system has not been added.

The backpack is reduced from about 237K to 47,387 triangles and about 3 MB; the radio is 16,762 triangles and about 1.1 MB with one material/draw. Authored textures remain, at 1K WebP resolution. Backpack vertex normals are rebuilt after geometry reduction. The original archives remain untouched. Offline reproduction: extract archives to bag/, radio/ and earth/; unpack the radio 7z to radio/extracted/; run `node tools/prep-boat-props.mjs <extracted-directory>`. The helper makes no network requests. Source provenance and derivative hashes are recorded in `public/data/boat-gear.json`. The archives did not bundle creator/licence metadata; original rights are retained and no new licence is asserted.

The Earth arrival uses the supplied TERRA colour/cloud maps on the existing correctly oriented geographic sphere. Its .blend file is not executed. A generated coastline globe remains the fallback. The cloud layer fades near the surface, and framing fits portrait as well as landscape screens.

Home now presents the title, one short invitation and Begin/Continue. Help, key bindings, Navigator mode and the offline note sit in optional How to play. Map and command HUD start closed; a small Controls button and H reveal controls during play. The compass remains in its lower-right position. Environment Studio stays accessible from home/help. The opening story appears in four timed text cards over a 17-second descent. New, returning and Navigator voyages have appropriate text; skip controls and immediate pause/resume remain. No generated voice-over or new audio downloads are used.

New-voyage story:
1. Point Nemo. Farther from land than anywhere else on Earth.
2. A wooden boat. A backpack. A radio. Everything you have is here.
3. Beyond the swell, somewhere, there is a shore.
4. Keep your bearings. Read the sky. Find your way to land.

`npm test` now runs every test script, including actual-model metre scale, surface contact, clearance and size budgets. A review-branch/PR verification workflow runs tests and builds without deploying. Main retains its GitHub Pages deployment workflow, now with tests before build. This update is prepared on a review branch; merging it into main is the live-deployment step.

Gear/opening validation: all 18 test scripts and the production build pass. Browser checks covered desktop/phone-width home and help, complete story playback, whole-globe portrait framing, original supplied textures, direct radio interaction and scene review. Real mobile-device frame rate remains unmeasured.

### GPS, handheld and marine encounters — 29 October 2026

The supplied rugged tablet is 29 cm high and sits in an angled holder on the bench directly ahead of the seat. Its screen faces the player and is tested for a clear line of sight from the normal seated camera. Open Inspect → GPS tablet → Use. The operable interface is registered to the model's glass; Inspect device restores rotation. Search 7,342 real populated places, countries, retained named Pacific islands, or signed latitude/longitude. Tap the map to select, drag/pinch/wheel to explore, Follow to recenter, World for the global chart, and Route to fit the passage. Plot passage replaces the course; Add waypoint appends another coastal stop. Courses use great-circle legs with coastline intersections checked in a worker, plus an adaptive offshore route grid. Inland towns lead to an offshore coastal approach, with the inland distance disclosed when plotted. Narrow inlets may use a nearby open coast. Failed searches remain errors rather than drawing a line through land.

The GPS uses the simulated boat's actual position and velocity. It does not request the player's browser location. Course, speed, cross-track distance, active leg and remaining passage update during the voyage. ETA appears only while making progress toward the current leg; a multi-month ETA at drifting speed is intentional. Navigation and the current leg save with the voyage. The Natural Earth 1:10m game chart is offline once loaded; it contains no surveyed depth, reefs, hazards or berth navigation. Provenance and licence notices are in `public/data/navigation-sources.json` and `boat-gear.json`.

Walkman reel meshes are separated around their authored axles, without replacing the cassette geometry. The boat and inspection copy share one transport phase. They turn only after Spotify confirms playback, and stop when paused, buffering, powered off or switched to radio. Start playback using Spotify's native Play control.

The Object Room Anbernic RG35XX retains its transparent shell and internals at 11.7 cm tall. Its original Pocket Garden runs on its physical screen. Play Pocket Garden, use the on-screen direction buttons or focus the model and press arrow keys; A explores, Enter pauses. Garden progress saves with the voyage. It can be packed into the backpack.

The six supplied marine models are converted without running embedded asset scripts. Orca, blue whale, dolphin and shark retain their authored skeletal animation; the static humpback uses restrained tail deformation with a surface/breath/dive cycle. Pods use staggered surfacing and separated paths. Animals avoid charted land. Every metre-scale check evaluates the actual skinned pose, not just unskinned source bounds.

| Encounter | Length | Natural appearance |
|---|---:|---|
| Humpback | 15 m | Slow surface, breath and dive |
| Blue whale | 27 m | Large open-water encounter, away from equatorial latitudes |
| Female orca | 6.5 m | Small pod with staggered breathing |
| Bottlenose dolphin | 3.2 m | Small pod in warmer latitudes, porpoising motion |
| Blacktip shark | 2.2 m | Warm coastal water; dorsal fin and shallow pass |
| Cargo ship | 220 m | Distant passage, typically 1.3–2.1 km away; first opportunity after 40–80 active minutes, then 1–3 hours between opportunities |

These are plausible game habitat filters and encounter schedules, not live animal/AIS tracking. Biological size reference: [NOAA blue whale](https://www.fisheries.noaa.gov/species/blue-whale) and [NOAA cetacean field guide](https://www.greateratlantic.fisheries.noaa.gov/public/public/web/NEROINET/Protected/whaletrp/docs/f-nwatlantic.pdf). Studio → View & encounters previews every asset independently, including a closer ship view, and provides separate life/shipping switches. Assets load when needed rather than downloading all six at entry. See `public/data/marine-encounters.json` for source archive hashes, scale, geometry and animation audits.

### Faster entry and quiet inspection

Inspect opens the model with direct drag/zoom and invisible keyboard equivalents. The item name is the picker. The generic view buttons, help copy and item tray are removed. Only the relevant primary action is exposed; pack/power/finish choices sit under Options and bag inventory under Contents. The GPS uses Use / Inspect to separate map gestures from rotating the hardware.

Startup loads the rowing boat and coastline data in parallel. Lossless native gzip packs reduce coastline transfer by 72%, the GPS catalogue by 73% and Anbernic transfer by 71% (see `public/data/startup-transfer.json`). The byte-identical originals remain as a fallback. The GPS catalogue, map paths and route worker initialize only when the tablet is selected; its unattended screen redraws more slowly. Equipment loads at most two assets at once, surface-detail downloads begin after entry, and the inspection lighting probe waits until the first item is opened. The build regenerates all transfer packs automatically. Lossless WebP copies of the lunar surface and ten material maps also remove 2.4 MB while retaining every decoded pixel. These are measured asset-byte reductions, not a claimed universal loading-time percentage.

Depth and reef source/tiling options are recorded in `docs/gps-depth-and-reefs.md`; neither dataset has been downloaded or installed.

## Connected water and sound update

Bow-relative water height drives impacts and spray; hull wetness persists and produces runoff. Wake spacing follows distance travelled, and each oar owns its contact trail. A low-resolution planar capture adds the actual boat to water reflections (384 px at up to 24 Hz, 192 px / 12 Hz for coarse-pointer devices); Studio can disable it independently. Screen rain is stronger and gusts leave short wet films.

Approved longer recordings include 9:06 sailing, 1:05 moving water, 3:00 wind, 5:12 rain/thunder and 2:56 cargo engine. Long layers use streamed media with overlapping seams and suspend when silent; they are not decoded as large startup buffers. Fabric, close water and orca breaths are separate events, and ship sound follows range and direction. The full orca recording is available only as a Studio audition; the live orca uses four isolated breathing excerpts.

Sources, individual approvals and usage are in `public/data/soundscape.json`; see `ASSET-CREDITS.md` and the in-game Sound credits link. Public HQ Freesound previews retain their full recording lengths.

Validation: `npm test` runs the complete suite, including journey continuity, dateline route guidance, contact-driven boat effects, streamed seams and reflection state restoration. `tools/generate-test-rom.py` creates an original NES letter-pattern ROM for browser QA; no third-party game content is included.


## Launch: deck, helm and finishes (October 2026)

The 8.2 m launch can be walked. Walking follows Tidewater's deck controller and boat-frame colliders (cabin walls, console, helm seat, bench, traps, hauler, bait barrel, bulwarks and transom), so the player moves with the rocking hull and cannot pass through the cabin, gear or rails. Taking and leaving the helm, and walking to the open deck to fish, are short glides rather than camera jumps. The launch keeps Pacific Drift's voyage integrator; Tidewater's full rigid-body controller is not ported.

Tidewater's boat materials are rewritten for WebGL in `src/launch-materials.js`: clear-coated hull paint with boot stripe, waterline scum, algae, streaks and scuffs; molded non-skid and aged gelcoat with screwed interior panels and a perforated headliner; varnished wood grain and a teak-and-holly sole; wrinkle-finish plastics, rope, fabric and salt bloom on bare metal; salt-hazed glass; alpha-tested trap netting; and a house flag that flies with the apparent wind.

The helm is live. The radar sweeps at 24 rpm and shows echoes only for real targets in 12 nm (the nearest land and passing ships). The chart plotter draws the actual heading, speed through the water and over the ground, track, position, the GPS route's next waypoint and the bearing to the nearest land. Gauges show engine speed from the throttle, coolant temperature, speed through the water, charging voltage and rudder angle. Six switches (navigation lights, deck floodlight, cabin light, radar, plotter, instrument lights) turn those things on and off and are saved with the voyage. Equipment on the launch rests on real supports (dash top, cabin bench, bait barrel lid, cockpit sole) and its arrangement is saved separately from the rowboat's.

## Fishing: guaranteed bite, uncertain catch

A valid cast (open water, clear of the hull, with a rig that suits the water) always produces a bite: the first within 7–24 seconds and, after a missed strike, the next within 6–15 seconds, never more than 30 seconds of active fishing. Only active time counts: pauses, hidden tabs, open dialogs and inspection freeze the wait, and reeling in or changing rig cancels it. Before casting, the fishing panel explains when the chosen rig cannot raise anything here (for example a 40 m rig in 8 m of water, or a surface rig south of every catalogued species' range) and suggests the rig that can. Bites come only from species whose simulated range includes the water. Strikes can still be missed and fish still run, escape and snap lines.

The catch journal shows all 16 species with original natural-history illustrations (see `public/fish/PROMPTS.md`), scientific names, first record, catch count, largest weight and estimated length, and each catch's date, position, rig, boat and kept/released status. Undiscovered species appear as silhouettes. Records are shared by both boats and the stored format remains readable by earlier releases.

## Sea, sun and spray (roadmap phase 1, November 2026)

The sun's highlight on the water is now a physically based (GGX) glitter path on the detailed surface normal, after Tidewater's water material. Facets that tilt toward the sun flash far brighter than the sky, and the scene is drawn into a half-float buffer so those highlights reach a small glow pass and a soft shoulder instead of clipping. Cloud cover dims the glitter. Devices without half-float render targets keep the previous direct path.

The sea varies at large scale, after Tidewater's sea detail: drifting gust patches roughen and darken the water, long glassy slicks lie along the wind in light to moderate air, and fresh wind lines foam up in windrows. Both boats leave a Kelvin wake: two arms at about 19.5° with transverse waves between them, their wavelength set by the boat's speed, with foam on the arms and the stern wash at speed.

Spray follows Tidewater's hull contact model (`src/hull-spray.js`). Five segments per side along the forebody waterline know their true velocity (forward speed, heave, pitch and roll) and depth in the passing sea; spray grows with how fast each pushes water aside and how hard it is driven into a wave. Strong events add mist that the wind carries. Spray blown back over the bow wets the boat, and any drop that reaches the eye lands on the view where it struck.

Water on the view follows Tidewater's lens droplets: each drop is a small lens showing a blurred, upside-down view of what lies behind it, with a highlight and a darker rim. Small drops cling and slowly dry; large ones slide and leave a wet trail.

## Whales and catches (roadmap phase 2)

Humpbacks, blue whales and orcas now breathe in runs, after Tidewater's whale behaviour (`src/whale-breath.js`). A whale rises slowly, blows three to six times (two to four for orcas) with the back and dorsal fin rolling under between breaths, then dives. A humpback arches and lifts its flukes clear as it goes down. Each blow is a column of mist that lasts through the whole exhale; if the boat is downwind and close, the drift wets the boat and puts fine drops on the view. Whales slow down while they are at the surface.

The whales leave marks on the sea (`src/whale-water.js`): churned white water that spreads and fades where a back breaks the surface and rolls, white water thrown up along the flanks, and the flat, glassy fluke print where a humpback dives. The marks are a few analytic patches the ocean shader reads, so they cost nothing when no whale is near.

Fish you land are 3D models with their own skins (`src/fish-skin.js`, a GLSL port of Tidewater's fish material): counter-shading, scales in rows that relieve the surface and fade out below a pixel, the lateral line, the gill cover's edge, lips and nostrils, an eye with a pupil, a streaked iris and a glossy cornea, silvery skin with an iridescent sheen, and fins striped with rays that thin toward the edge. Each of the 16 species has its own proportions and markings on a shared body plan: an albacore's long pectorals, a yellowfin's sickle fins, an opah's deep spotted disc, a skipjack's belly stripes, a wahoo's bars. The fish thrashes on the line as it comes aboard. The catch card shows it with its jaw open and its body curled; drag it to turn it over. The journal keeps the illustrated plates. `tools/fish-review.html` (with the dev server) shows every species side by side.

Signs of fish: every so often in daylight a flock of terns and shearwaters gathers a few hundred metres off and works a bait school, wheeling low over one patch and plunging into it with a splash (`src/feeding-birds.js`). A note gives the distance and bearing when a flock forms. A float cast within about 120 m of a working flock is taken in less than half the usual wait. The birds are procedural, so no new asset was downloaded.

## Billfish, field notes, the flag and the puzzle book

The catalogue now has 25 species. The new ones are swordfish, blue, black and striped marlin, Indo-Pacific sailfish, dogtooth tuna, narrow-barred Spanish mackerel, great barracuda and rainbow runner. The billfish have their own body plans in `src/fish-skin.js`, with a bill, a tall or sail-like dorsal fin and a crescent tail. Swordfish feed near the surface at night, so they are several times more likely to bite after dark. Their journal plates were made with Magnific in the same style as the first sixteen (see `public/fish/PROMPTS.md`).

Every species has field notes in the journal (`src/fish-notes.js`): where it lives, at what depth, its usual size, and a short note on what to look for. Once a species has been caught, the note changes to a paragraph about its life. The southern opah's 3D skin is now unspotted, as the species is.

Both boats fly the South African flag. The launch flies it from its existing staff, and the rowing boat from a new staff on the starboard quarter (`src/sa-flag.js`). The cloth streams with the apparent wind and droops in a calm.

The oilskin and lifejacket in the launch's wheelhouse now hang apart, so they no longer pass through each other. `src/motorboat.js` will swap in two Magnific garment models (`public/models/garment-oilskin.glb` and `garment-lifejacket.glb`) once they are added and `GARMENT_MODELS_SUPPLIED` is set to `true`.

A puzzle book lies on each boat. Press P, choose Puzzles, or point at the book and press F. It holds two puzzles that change every day (UTC) and are the same for every player on that day: a five-letter word to find in six guesses, and a criss-cross of sea and sailing words with numbered clues (`src/puzzles.js`, `src/puzzle-book.js`). Progress is kept in the browser. Practice puzzles open once the day's puzzle is finished.
