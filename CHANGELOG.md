# Changelog

## Mapas do [P]: o carro agora anda
- O chão de alguns mapas (Meihan em especial) ficava quase todo de fora da física por causa de faces viradas para baixo: agora conta, e o carro não cai nem trava no vazio.
- Rampas e trepidação do distrito não valem mais dentro dos mapas (criavam "degraus" falsos que paravam o carro); picos de placas/cones no chão são suavizados.
- Spawn: não nasce mais em telhado; escolhe asfalto baixo e plano e já olha para o trecho reto mais longo.
- Okaru: as peças do .map têm vãos entre si (é assim no mapa original); o carro anda em cada trecho.

## Tela de carregamento estilo GTA e novo nome: Neon Coast
- Nova tela de carregamento: cena de pôr/nascer do sol com silhuetas, título grande contornado, dicas em português que trocam e barra fina com porcentagem.
- O jogo agora se chama Neon Coast (título da página, tela de carregamento e abertura); textos do carregamento em português.

## Mapas do [P]: peças no lugar, carros funcionam e chão certo
- Mapas de vários arquivos (Akina, Okaru, Tsukuba) tinham as peças empilhadas na origem: agora cada peça vai para a posição do .map (Tsukuba monta 2x2; a peça 5 sem posição saiu).
- O F1 spawna carros nos mapas e dá para dirigir (chão do mapa nos carros, sem borda/retorno do distrito).
- Chão: telhados/coberturas sobre pistas e lâminas de água não contam como chão (Meihan não nasce mais no telhado); o mapa é erguido para 60 m (fora do plano do mar); nasce no asfalto.
- Mais luz nas encostas (faces viradas ao contrário não ficam pretas).

## Rádio [R] e trânsito da rua infinita
- [R] libera o cursor do mouse ao abrir o painel.
- Música por link: volume depois do equalizador e limitador mais suave (menos chiado).
- Rua infinita: carros no mesmo ritmo e escalonados entre as pistas (sem pares lado a lado); o carro do NPC não freia mais por você estar atrás dele; encostar não o paralisa.

## Áudio mais estável e carros que não congelam
- AudioContext com latencyHint 'playback' (buffers maiores: a música não falha quando o quadro demora).
- Na rua infinita, carro tocado pelo jogador fica parado no máximo 1 s.

## Rua infinita: carros não param do nada, sem carros lado a lado, menos engasgo
- Na rua infinita o trânsito ignora faixas de pedestre e semáforo (era o que fazia os carros pararem do nada).
- Reaparecimento espaçado: 55 m na mesma pista e 24 m entre pistas, para sobrar espaço para passar.
- Carros parados e modelos carregam aos poucos (1 carro por vez, 2 modelos a cada 1,5 s) para não travar a música/frames.

## Rua infinita: fluxo de carros para passar entre eles
- Os carros do trânsito reaparecem sempre à frente de quem dirige (170 m ou mais, na direção em que você anda), formando um fluxo contínuo nas 2 pistas.
- Espaçamento mínimo menor (26 m) e mais carros no trânsito.

## Rua infinita: modelos do jogo parados, colisão, NPCs e prédios
- Carros parados usam os modelos do jogo (MTA) em vez dos genéricos.
- Trânsito nas 2 vias, todos no mesmo sentido.
- Colisão para palmeiras, postes e carros parados da rua infinita.
- "Tirar os NPCs" e "Tirar os carros" do F1 valem também na rua infinita.
- Corrigido: prédios com só as janelas flutuando (par base/detalhe separado na emenda dos blocos).

## Rua infinita: personagens do jogo, prédios nos vazios, mão única e carros parados
- Pedestres da rua infinita usam os personagens Mixamo do jogo (mesmas roupas e animação de caminhada).
- Prédios preenchem as ruas laterais e o fundo dos quarteirões (fim dos vazios).
- Trânsito de mão única (todos sentido sul) e carros estacionados no encostamento.

## 2026-12-11: endless street on by default

- The street no longer ends in barricades and an invisible wall: the endless street is now on at start (F1 "Rua infinita" turns it off; the choice is remembered in the browser).

## 2026-12-11: endless street uses the real hotels

- The endless street no longer draws its own boxy buildings: it repeats the real district. A tile is the hotel run z -292..292 (cross streets at +-79, +-190, +-300), 600 m long; tile 0 is the real world, tiles n are clones of its hotel groups (same models, textures and distance LOD, via lod.js `cloneLod`) moved by 600 n, with a generated ground (same lane markings and crossings), palms, street lamps and the pedestrians. Five tile slots follow the viewer, so the street never ends. The real far hotels (|z| > 300) are hidden while it is on, the tiles fill in for them.

## 2026-12-07: endless street (F1 "Rua infinita")

- New `world/endless.js`: past the hand-built district (|z| > 960 m) Ocean Drive goes on without end in both directions. One-block chunks (110 m, a cross street in the middle) are generated around the viewer from a per-chunk seeded random and recycled from a pool: asphalt with lane markings and zebra crossings, sidewalks, park lawn and promenade, sea wall, sand; the hotel row (varied pastel facades, windows drawn in the shader from the world position) with taller towers behind; palms, street lamps; 90 pedestrians walking the sidewalks and the park (re-placed around you).
- Turning it on lifts the z ends of the walkable/drivable extent (and the soft tapers), takes the end-of-world barricades away and makes the traffic loop window follow the viewer (cars re-enter anywhere in 920 m around you, out of sight).
- Pedestrians and the generated hotels are scenery (no collision); the drivable limit on the west is still the hotel line.

## 2026-12-07: spectator mode (N)

- **N** (on foot) turns on the spectator camera: the character stays put, the camera flies free (WASD, Space up, C down, Shift fast, mouse wheel = speed). **Tab** follows the nearest car (Tab again = next car, Shift+Tab previous): mouse orbits, wheel zooms; **F** back to the free camera; **N** leaves. Cars, traffic and sound (heard from the camera) keep running. Not available while driving.

## 2026-12-07: doors open when you get in and out

- Getting into any car with MTA doors (driver or passenger side): that front door swings open, stays through the camera transition and shuts behind you. Getting out: the door on your exit side swings open and shuts after ~2 s. A door you opened yourself in the Z panel is left as it was. The hero convertible has no door parts yet, so it has no animation.

## 2026-11-29: wheel setup, i8 doors closed, car panel while driving

- Car panel (Z), new "Rodas" section: wheels in toward the body (-5..+12 cm), front and rear camber (top of the wheel leans in, 0..25 deg); saved in the browser.
- Saveiro: the wheel dummies sat 6 cm off the radius (front low, rear high); wheels are now set to the radius, all four touch the road.
- i8: the doors were exported still in their open pose (hence raised when "closed"); re-converted so they sit shut and swing up when opened.
- The panel and X / G look for the car you are driving (not the camera, which in chase view is farther than 6 m away).
- Door animation tolerates low frame rates.

## 2026-11-29: i8 scissor doors, doors on every MTA car

- The i8's doors now swing up and out (the scissor flag was read from a name the loaded model did not carry, so they used the normal hinge and went inward).
- The Z / X / G search uses world positions, so the traffic's MTA cars (whose group is moved, not the instance) can be opened too.

## 2026-11-29: car panel (Z): pick what opens, custom suspension, side sparks

- **Z** opens a car panel (nearest car, or the one you are in): a slider per door / bonnet / boot to open each part as far as you want, plus Open all / Close all. X bonnet and G boot still toggle.
- The same panel has the suspension: Rebaixar slider (lower up to 15 cm, or raise), spring hardness, damping and the presets; saved in the browser. The F1 suspension select was removed. Lower cars scrape more on the bumps.
- Scraping throws sparks along both sides of the car and from the middle.

## 2026-11-28: doors, bonnet and boot open; the suspension lowers / raises the car

- The MTA cars are converted again with the doors, the bonnet and the boot as separate nodes hinged on their dummies (dff2glb vehicle.py: part_door_lf / rf / lr / rr, part_bonnet, part_boot; the i8's scissor doors swing up). **Z** doors, **X** bonnet, **G** boot on the car you are in or standing next to (world/mta-vehicles.js toggleCarParts). Not on the convertible hero, nor on parked cars still drawn from the batch (they switch to the full model when you come within ~60 m).
- F1 suspension presets also set the ride height: Rebaixada lowers the body 8 cm over the wheels, Alta raises it 13 cm.

## 2026-11-28: car suspension, underbody scraping

- Cars: the nose lift / dive under acceleration is low-passed and better damped (it used to flick up and down); suspension presets in F1 (Macia, Normal, Dura, Rebaixada, Alta) set spring, damping, pitch and underbody clearance.
- The belly hangs up on a speed bump / kerb when the ground under the middle of the car rises past the clearance: body held up, the car drags, a thud and a stream of sparks.

## 2026-11-28: no parked Mazda2, taller speed bumps

- The parked Mazda2 is no longer built (nor its model loaded, nor its minimap pin).
- Speed bumps 20 cm high and 4 m long (were 10 cm / 3 m).

## 2026-11-28: more bass in the equalizer, speed bumps

- Equalizer: seven bands with three under 150 Hz (32 / 60 / 110 Hz), +-18 dB, new presets (Graves, Graves máximo, Paredão), a limiter against clipping and a spectrum that resolves the bass.
- Speed bumps (lombadas) across Ocean Drive's lanes between the cross streets (world/bumps.js; also in the ground height, so cars and the walker go over them). F1: "Tirar as lombadas do mapa".

## 2026-11-28: every [objetos] model in the [B] editor

- All 28 objects of projetosystem/mta `[objetos]` (speaker boxes, paredões, trios, horns, motors, tarps...) are available in the sound-system editor (public/models/objetos + a thumbnail each). Enter / G opens a selection gallery with each model's picture, name and size and a category filter (click, or arrows + Enter, Tab for the category); T swaps the selected box through the same gallery. Models load from .glb, or from a .glb.json copy where a host cannot serve .glb. The HUD hint says R music instead of Q radio.

## 2026-11-28: equalizer in the music panel

- [R] has an Equalizador section: 6 bands (60 Hz - 10 kHz, ±12 dB), presets (Flat, Graves, Paredão, Vocal, Agudos, Rock) and a live spectrum.

## 2026-11-28: music stutter

- Fewer audio-thread automation events (listener pose ~30/s, music panner ~15/s, only on change), equal-power panner instead of HRTF for the link music, AudioContext latencyHint 'balanced'.

## 2026-11-28: speakers stay on the car

- The [B] boxes stay on a car when the player gets out (a copy is left on that car); the link music is fixed to the car's body, so it stays there as you walk away. Outside volume is louder and falls off more slowly (up to 300%).

## 2026-11-28: music panel [R]

- The car radio (Q) is gone. [R] opens the music panel: link (.mp3 / YouTube) or file, 3D from the car's speakers, with separate volumes inside and outside the car. The link box moved out of F1; R no longer recovers the vehicle (Backspace still does).

## 2026-11-28: 3D music by link

- F1 music (link or file) now comes out of the car's speakers in 3D (PannerNode at the sound-system boxes, follows the car; YouTube follows the distance in volume only). The radio mute silences it.

## 2026-11-21: MTA maps

- Map materials: GTA's grey tints no longer halve the textures (dark slopes/trees), foliage is cut-out
  instead of blended, a floor of emissive light on shaded slopes.

- `public/models/mta-maps/<id>/*.glb` (+ `index.json`): 5 circuits / touge roads (Touge Akina, Nikko, Okaru, Tsukuba, Meihan Circuit) converted from
  the same MTA pack (textures at 512 px, 48 MB in all; same licence note as the vehicles).
- `src/world/mta-maps.js`: **P** opens a teleport list; a map loads on first use, the district
  is hidden and the walker walks on a height grid rasterised from the map's own triangles
  (spawn on a road, facing along it). P again, the first entry, or a number key goes back to
  Ocean Drive. On foot only for now: the cars still drive on the district's world.

## 2026-11-22: F1 panel and MTA skins

- MTA skins reconverted with every part (face, shirt, trousers, shoes...: the BinMesh index lists of the DFFs were not read, so each skin had one texture over the whole body); `world/mta-skins.js` merges the parts with one material each.

- F1 panel: button to despawn the spawned car; low graphics redraws the sun shadow every 1 s instead of every 0.2 s (no recompile hitch); the BMW i8 and the Saveiro Cross (in the files, never used) are now in the fleet and in the spawn list.
- Sound: the F1 panel can switch each kind of sound off (sea, palm wind, gulls, traffic cars, own vehicle, horns, steps, radio, bar music); each module now has its own bus in audio/index.js (setCategoryMuted).
- F1 panel: music by link (an .mp3 / direct audio link, or a YouTube video / playlist through YouTube's hidden embedded player); the 'Rádio' mute silences it.
- Sound system (B): works in every vehicle (cars, the bike, the quad), not only the convertible; one saved layout per car model.
- MTA skins: hands and forearms of arms hanging at the sides were left behind when the arms were raised (carried by the hips, they curled in like hooks when walking); the whole arm is raised now.
- MTA skins: a skin chosen before the game starts no longer comes out stretched (the fit used a stale world matrix of the person's parent); the projected ground shadow now follows the skin.
- MTA skins: the arms are matched to the skeleton (shoulder at the arm bone, length to the hand bone), so the elbow no longer folds into the belly and the hands are not stretched.
- F1 panel: spawn any MTA car in front of you, take the cars (traffic and parked) and the NPCs off the map, and a low-graphics switch (half render scale, no sun shadow) for weaker PCs. Choices are kept.
- Drivers in low cars (Supra...): the feet no longer go through the floor and show under the body (ankles held above the floor level by the leg IK).
- MTA skins: only the first mesh of each LOD carries the skin (the leftover copies drew skin over the head).
- MTA skins: the arms (angled down in the files) are swung up to the skeleton's T-pose before the weights are taken: no more stretched slabs where the hands move.

- MTA cars (traffic and the one you drive) are lifted by what their tipping body would sink into the road (nose dive, roll): no more bumper through the asphalt.

- F1 opens a panel: FPS readout, and the skin of the player and of the NPCs (original, one MTA skin, or a
  mix of all 20). `public/models/mta-skins/*.glb` are static meshes; `world/mta-skins.js` fits each one
  to a person's own skeleton at load (scaled to the body, vertices weighted to the nearest bone
  segments), so every existing animation moves it. Arms can stretch a little in wide poses.

## 2026-11-21: MTA vehicles

- Fixes: zero-length normals in the converted files repaired at load (black screen next to the Golf); the seat anchor mirrored to the steering-wheel side; a traffic car you take keeps its model; the traffic cars have drivers.

- The road traffic now draws the MTA bodies too (wagon / crossover / pickup use the nearest model, scaled to the kind's length); no brake lamps or drivers on them yet.

- `public/models/mta/*.glb`: converted from the MTA pack
  (github.com/projetosystem/mta) with `dff2glb` (DFF + TXD -> GLB, 4 separate wheel nodes,
  body-colour material `paint`). **Third-party GTA/MTA models: the original authors' terms
  apply; check them before publishing the game.**
- `src/world/mta-vehicles.js`: the parked fleet is drawn from them near the viewer (each body
  kind picks a model by paint) and the cars the player drives are made from the same files;
  the traffic keeps the generic bodies. Kinds without a model (wagon, crossover, pickup) and the
  bikes / ATV keep the generic ones: the armoured/odd MTA models, the Kawasaki and the quad were removed.

## 2026-11-20: Sound system

- `src/vehicles/sound-system.js`: speaker boxes (subwoofer, trio, paredão, horn) on the
  convertible's sprung body. **B** in the car opens an editor: add / remove / select boxes, move,
  turn, tilt and resize (W/H/D); saved in localStorage. Their total volume drives the radio's bass
  (`audio.radio.setBass`: opens the highpass, boosts 55 Hz and the low shelf) and the cones pump
  with the music. Boxes are procedural; optional models in `public/models/sound/{trio,paredao,corneta}.glb`
  replace them when present (not included: third-party originals).

## 2026-11-18: Mazda2

- A 2015 Mazda2 hatchback (`public/models/mazda2.glb`) is parked at the nearest free bay of the
  west curb to the convertible, loaded with the `GLTFLoader` (`src/world/mazda2.js`, started
  early from `preloadCars`). The file is fitted to the scene: scaled to the real car's 4.06 m,
  its origin the middle of the wheelbase with the tyres on the road, turned to face south like
  the rest of the curb (the model's nose is at -z), and given a collider and a contact shadow.
  Its materials are rebuilt per part (lacquer, chrome, rubber, alpha glass in place of the
  file's transmission glass) on the same reflection chunks as the fleet. It is scenery for now
  (it blocks the walker, but cannot be driven) and is left out of the `?shot` frames.
- **Provenance:** *2015 Mazda2* by ActsOfDoge on Sketchfab
  (https://sketchfab.com/3d-models/2015-mazda2-a288a11333a044689702cc5d3f910a5d), under the
  Sketchfab Standard license. Check that license before redistributing the file.

## 2026-10-01: fast travel

- The number keys 1–0 (touch: a pin button top right with the same list) jump to ten places
  through a quick fade to warm white: the beach waterline, your car, the hotel sidewalk, the
  promenade, the 11 ST crossing, a café, the convertible, the ATV, the lifeguard tower deck and
  the start. Each spot is resolved when used, clear of every collider and facing the sea or
  down the street. Driving, the road destinations take the car along and set it down at rest in
  a lane; the others get out first. A small art-deco caption names the place.
  (`src/player/fasttravel.js`, checked by `node tools/fasttravel-test.mjs`.)

## 2026-09-30: cars, people and the open world

The walk became a drive. The street's cars are now models built in Blender, the 1950s
convertible at the curb can be driven, the drive has traffic, the sidewalks, cafés and benches
have people, and the whole district is an open world: any parked car or stopped traffic car can
be taken, and the car can go over the park lawn, down the seawall ramps, onto the sand and into
the surf. There are no weapons, no fighting and no real brands; taking a traffic car is a
borrowing, and its driver gets out and waves.

### Cars, modelled in Blender

- A hero convertible (a two-tone 1950s car with fins, a chrome spear, wide whitewalls, a
  tuck-and-roll bench, a banded dash cluster with a working speedometer, pedals, wipers, vents
  and a rear-view mirror) and a fleet of seven modern bodies (sedan, SUV, hatch, coupe, pickup,
  wagon, crossover), all authored in Blender by Python scripts in `blender/` and exported as
  Meshopt-compressed GLBs (`public/models/`).
- Each modern body has a generic cockpit (steering pivot and grips, eye anchor, speedo binnacle
  and needle, headliner, pillars, door cards, pedals, mirror) and a collapsed far level of detail.
- The parked fleet is drawn as BatchedMesh LODs with chunked culling; lacquer paint, chrome and
  glass take a local reflection probe; contact shadows are computed textures.

### The drivable convertible

- A sim with a sprung body (squat, dive, roll), a synthesized V8 (starter, lope at idle, load),
  a horn, the driver's view and a chase camera, and touch controls.
- The player's body at the wheel: hands hand-over-hand on the rim with a curled grip, feet on
  the pedals, the head hidden from the driver's eye.

### Traffic

- An IDM traffic sim on the drive, 30 cars of all eight bodies and classic convertibles, stopping
  at the crosswalks for pedestrians, at the cycling 11 ST signal (three-lens heads on a
  Miami-Dade-style mast arm) and for the player, with positional engines, Doppler, brake lights
  with a crimson halo and contact shadows.
- It reacts to the player: predictive braking, a startle beep with the driver's honk gesture,
  swerving round a partial block and passing a car left standing in the lane.

### People and drivers (Mixamo)

- A crowd of walkers, joggers, skaters and people sitting at cafés and on benches, and a seated
  driver in every traffic car, all Mixamo characters with Mixamo animation clips (walks, jogs,
  idles, sitting, talking, phoning, driving, honking, waving), retargeted and optimized into
  `public/models/people/`.
- Grounded with foot contact patches and long low-sun shadows; they dodge vehicles, never
  sidestep into one, and turn their heads to a car coming their way.

### Open world, phase 1

- Enter any parked car at its door (E / F, either side), drive it anywhere, get out anywhere.
- Surfaces: the park lawn, seawall ramps down to the beach, soft sand you can sink and bog in
  (rock it free, or R to recover), wet sand and the shallow surf, where the engine drowns if the
  water reaches the intake.
- Curbs, collisions and impulses against the street furniture; soft world ends that turn you
  back; skid marks on a handbrake slide; a speedometer HUD in the loading card's Art Deco manner.

### Open world, phase 2

- Take a stopped traffic car at its driver's door: the driver gets out, waves and walks off.
- The last car you got out of is saved across reloads, dents included.
- A minimap (heading up or north up, the saved car marked), a car radio with three generative
  stations (Bossa at Dawn, Sunrise Synth, Clave Café), knockable bins, news boxes, barricades and
  cones, road-closed ends, light dents on the modern cars, parked classics in the curb rows,
  and water spray and a foam wake round the wheels in the surf.

### Polish (this release)

- Getting into a car: the camera is in the driver's head from the first frame, and the seated
  body stays hidden until the look has turned (no headless torso or long arms seen from outside).
- A traffic driver getting out: the door swings open and shuts behind them, they have a foot
  contact patch, and they walk off round the car's rear, out of the new driver's way.
- HUD: the riding key hints are small, bottom left, and fade 4 s after getting in; the radio card
  is a transparent caption between gold hairlines that fades after 3 s; the minimap has an
  outline and a drop shadow, a larger chevron, an N badge and lighter roads.
- Skid marks: soft, patchy grey-brown rubber (about 0.35 opacity) on the asphalt only, broken at
  a curb step or a change of surface; ruts in the sand and flattened grass from every tyre.
- Sand and surf: the car sits 8-12 cm into the sand and the water; spray is thin, long streaks
  that glow gold when backlit by the low sun; fine sand is thrown off the tyres on dry sand.
- Dents: each vertex is capped in how far it can be pushed in, with a smooth falloff and normals
  kept on the modelled side, so the grille and panels no longer tear or open black holes.
- World edge: Type III barricades with three striped rails, a sign plate and sandbags; the
  placeholder blocks past the cross streets' barricades fade into the haze.
- Perf on an RTX 4060 at 1920×1080, high tier (`tools/perf-primary.mjs`): GPU median 6.2 ms;
  CPU work p95 by phase: walking 7.9, ATV 5.0, cockpit 5.8, driving 3.7 ms.

### Asset provenance

- **Characters and animations:** Mixamo (Adobe), used under the Mixamo license (free for use in
  projects, including commercial; the raw assets are not redistributed as a standalone library).
  Characters: Bryce, Elizabeth, Lewis, Megan and Sophie; clips as listed above.
- **Normal maps:** Poly Haven, CC0: *Leather White* (the convertible's vinyl) and *Dirty Carpet*
  (the footwells), at 1K, converted to WebP (`public/textures/cars/`).
- **Cars:** modelled in Blender by this project (`blender/*.py`, `blender/cars.blend`).
- Everything else (the hotels, palms, street, beach, ocean, sky, signs and every sound) is still
  generated in code at load time. All hotel names are invented.
