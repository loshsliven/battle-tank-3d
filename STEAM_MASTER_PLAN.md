# DEFENSE BUDGET — Steam Quality Master Plan & Component Audit

> **Why this file exists:** Most AI-assisted indie games fail on Steam because they stop at *"it runs and has features"* instead of reaching *"every frame, sound, turn, click, and joke feels deliberately crafted by a human studio."*
>
> We will work through every single section below **one by one**, ruthlessly polishing each component until it passes the **Steam Skeptic Test**: *Would a stranger who paid $9.99–$14.99 play this for 2+ hours, leave a positive review, and recommend it to a friend?*

---

## Overall Verdict Tracker

- **Project:** `/home/loshkotel/.gemini/antigravity/scratch/battle-tank-3d`
- **Current Build:** `?v=40` (`styles.css?v=39`, `levels.js?v=39`, `weaponIcons.js?v=39`, `garage.js?v=39`, `keybinds.js?v=39`, `game.js?v=40`) (10 Island Shapes + Safe Shaped Spawns + Progressive Waves + 5-Tank Powers + Custom SVG Weapons)
- **Locked IP Name:** **DEFENSE BUDGET** — *"800 billion for ONE tank."*
- **Steam Readiness Verdict:** `PROTOTYPE — SECTIONS #1–#2 COMPLETE · #11 DSP FOLEY UPGRADED, WORKING THROUGH CRAFT PASS`
- **Goal:** `STEAM LAUNCH READY` (every P0/P1 component checked `[x]` and verified live)

| # | Component | Current | Priority | Status |
|---|---|---|---|---|
| 1 | Original IP, Identity & Store Hook | **10/10** | P0 | `[x]` |
| 2 | Main Character, Personality & Humor | **10/10** | P1 | `[x]` |
| 3 | Lore, Story Arc & Mission Progression | 4/10 | P1 | `[ ]` |
| 4 | Hero Tank Model, Upgrades & Customization | **8/10** | P0 | `[~]` |
| 5 | Enemy Roster, Readability & AI Behavior | 5/10 | P0 | `[ ]` |
| 6 | Bosses — Visuals, Multi-Phase Mechanics & Killcam | 6/10 | P0 | `[ ]` |
| 7 | Weapons, Arsenal Synergy & Balance | 6/10 | P0 | `[ ]` |
| 8 | Movement, Cameras, Cockpit & Game Feel ("Juice") | 6/10 | P0 | `[ ]` |
| 9 | Arena Terrain, Physics & Storytelling Props | 6/10 | P1 | `[ ]` |
| 10 | Art Direction ("Polished Yet Vintage") & Shaders | 4/10 | P0 | `[ ]` |
| 11 | Sound Effects, Foley, Stereo & Adaptive Music | **9/10** | P0 | `[~]` |
| 12 | Economy, Salvage Loop & Hangar Progression | 5/10 | P1 | `[ ]` |
| 13 | Game Modes, Challenges & Replayability | 5/10 | P1 | `[ ]` |
| 14 | Menus, HUD, Onboarding & Typography | **8.5/10** | P0 | `[~]` |
| 15 | Map Editor & Steam Workshop Foundation | 6/10 | P2 | `[ ]` |
| 16 | Split-Screen & True Online Co-op (P2P Relay) | 4/10 | P1 | `[ ]` |
| 17 | PC / Steamworks Standards & Accessibility | 3/10 | P1 | `[ ]` |
| 18 | Steam Demo, Polish Gate & Anti-Slop Audit | 2/10 | P2 | `[ ]` |
| 19 | **Google Suite Asset Production Pipeline (Visuals, Worlds, Audio)** | 1/10 | **P0** | `[ ]` |

---

## 19. Google Suite Asset Production Pipeline *(P0 — Core Production Pillar)*
> **Principle:** Inline SVGs and bare browser oscillators are prototype placeholders only. To compete on Steam, **every character, world surface, background vista, weapon icon, cutscene, music stem, and radio voice line** must look and sound like a cohesive, deliberately art-directed indie production.

### Visual Pipeline (Characters, Worlds, Backgrounds & UI)
- `[ ]` **Master Style Reference Sheet** (Nano Banana / Imagen + Whisk/Flow): lock ONE cohesive *"painted miniature toy-diorama military satire"* palette & brushwork style before generating bulk assets so every piece looks made by one art director.
- `[ ]` **Character Portraits (Painted PNGs w/ clean alpha):**
  - *Cmdr. Pip* (`neutral`, `smug`, `alarmed`, `cheering`)
  - *Lt. Mags* (`neutral`, `smug`, `alarmed`, `cheering`)
  - *Commandant Brick* (`neutral`, `smug`, `alarmed`)
  - All 10 *Boss Generals* (`neutral`, `enraged`)
- `[ ]` **Tileable 3D PBR-Style World Textures:** weathered terracotta brick, scratched gunmetal steel, cracked concrete, desert canyon dunes, lush meadow turf, glacial cracked ice, basalt lava rock, wooden/stone bridge planks, oil-stained hangar deck (with matching roughness/bump maps).
- `[ ]` **World & Background Vistas:** painted panoramic skyboxes per biome (Sunset Fortress clouds, Desert mesas, Arctic aurora, Jungle mist, Volcanic ash clouds, Citadel skyline).
- `[ ]` **Comic-Panel Campaign Cutscenes:** illustrated Act I / II / III story panels (after OP-03, OP-07, OP-10).
- `[ ]` **Weapon, Power-Up & Salvage Icon Art:** crisp painted badges replacing all UI emoji glyphs.
- `[ ]` **Steam Store Capsules & Motion Stingers:** key art capsule + optional Veo title/boss intro stinger clips (keep Steam trailer mostly real gameplay).

### Audio Pipeline (Hollywood Foley, Music & Voices)
- `[ ]` **Layered Hollywood Foley Engine (`src/audio.js`):** canyon convolution reverb, warm saturation, compressor, stereo spatial panning, diesel V12 + track clanks + turret servo whine, shell casings, brick cascades, steel ricochets, fireball tails, war-horn BRAAAMs — **plus external WAV/OGG/MP3 override loader** for real recorded studio files.
- `[ ]` **Original Multi-Stem Soundtrack (Lyria / MusicFX):** *Title Brass-March*, *Hangar Chill Garage*, *Combat Calm*, *Combat Intense*, *Boss Heavy Showdown*, *Victory/Defeat*.
- `[ ]` **Radio Voice Acting (Gemini TTS / Chirp):** actual spoken funny lines for Pip, Mags, Commandant Brick & Bosses processed through a vintage tank-helm bandpass + static crackle filter.
- `[x]` **Studio Foley Layering (CC0 / Sonniss GDC / ElevenLabs SFX):** 31 real CC0 1.0 Public Domain WAVs downloaded, trimmed & loudnorm-mastered into `assets/audio/sfx/` (`21/21` SFX slots loaded with round-robin variations + ±6% pitch jitter + `LICENSE_CC0.txt`).

### Steam Compliance & Quality Gate
- `[ ]` Honest **Steamworks AI Content Disclosure** prepared before store submission.
- `[ ]` Every generated visual manually inspected, cropped cleanly, color-normalized, and checked for artifacts before shipping.

---

## 1. Original IP, Identity & Store Hook *(P0 — Legal + Discovery)* — DONE (`?v=12`)
- **Locked IP Name:** **`DEFENSE BUDGET`**
  - Multi-layered satirical hook: literal defense of the golden Eagle statue on a shoestring scrapyard budget + universal global-news/meme resonance + ties straight into the Scrap/Cells/Cores garage economy.
- **Tagline / Capsule Sub-hook:** *"800 BILLION FOR **ONE TANK**"*
- **1-Sentence Elevator Pitch:** *"Toy-diorama tank defense with destructible fortresses, unhinged bosses & 4-camera mayhem."*
- **Visual Identity:** Brushed dark gunmetal (`#0c0e14`), tax-audit brass/amber gold (`#ffc857`), hazard stripe yellow/charcoal, and crisp tactical cyan (`#38e8ff`) over sunlit miniature diorama biomes.
- **Completed Acceptance Criteria:**
  - `[x]` Purged every leftover *"Battle City"*, *"Iron Eagle"*, *"NES Battle City"*, and *"8-BIT NES"* user-facing reference across `index.html` and `src/` (unified storage keys to `db3d_*` with legacy high-score fallback, renamed export to `defense-budget-map.json`, renamed BroadcastChannel to `defense_budget_lobby_*`).
  - `[x]` Locked original IP brand, meta description, tagline, sub-hook, and color identity on the full-bleed Title Screen.
  - `[x]` Replaced the intro fanfare in `src/audio.js` with a **100% original** D-minor -> F-major brass-march motif with snare snaps.
  - `[x]` Locked the **3 GIF-able Steam Trailer Moments**:
    1. *Rail Laser Demolition:* Firing a diagonal violet Rail Laser shattering brick + concrete walls and chain-exploding 3 red barrels in one frame.
    2. *Tactical Crossing:* Cryo-freezing a rushing river into a glowing Ice Bridge while dodging a mortar warning ring.
    3. *Peak Defense Spending:* A golden `APEX IV` tank wearing the **Tactical Duck** topper slamming into a Phase-2 Boss in slow-mo while Scrap Bolts shower the arena.
---

## 2. Main Character, Personality & Humor *(P1 — Soul & Shareability)* — DONE (`?v=14`)
- **Completed Acceptance Criteria:**
  - `[x]` Created **Rookie Commander "Pip"** (P1) and **Lt. Mags** (P2) with expressive custom inline SVG radio portraits (`neutral`, `smug`, `alarmed`, `cheering`) in `src/characters.js`.
  - `[x]` Created **Commandant Brick** (rogue terracotta TV-monitor AI) + custom-colored armored **Boss General** portraits (`neutral`, `enraged`).
  - `[x]` Added **non-blocking top-left Radio Intercom** with chirp SFX (`playRadioChirp`) and cooldown-gated reactive micro-quips on deploy, 3×+ combos, low armor HP, crate looting, upgrades, boss intro, boss Phase 2, and victory.
  - `[x]` Added world personality: scared Scouts pop `NOPE!` and back up from `APEX IV` tanks, plus celebratory **victory fireworks** burst over Eagle HQ on Stage Clear.
---

## 3. Lore, Story Arc & Mission Progression *(P1 — Campaign Purpose)*
- **Current state:** 10 mission briefings (`OP-01`..`OP-10`) exist with funny satire in `src/campaign.js`. Completed stages persist locally.
- **Why Steam ignores it today:** Briefings are isolated text cards with no real 3-act escalation, mid-campaign twists, or memorable ending payoff.
- **Perfection target:**
  - `[ ]` Structure the 10 ops into **3 Clear Acts** with distinct visual banners & stakes:
    - *Act I (OP 01–03):* Perimeter Defense (Scrapyard → Desert → Arctic)
    - *Act II (OP 04–07):* Pushing Behind Enemy Lines (Jungle → Volcano → Citadel → Dunes)
    - *Act III (OP 08–10):* Storming the Omega Core (Tundra → Caldera → Final Showdown)
  - `[ ]` Add **short skippable comic-panel / radio-transmission scenes** after OP-03, OP-07, and OP-10 victory (no heavy text walls—punchy illustrated panels!).
  - `[ ]` Add a real **Victory Ending Screen & Credits** after OP-10 + unlock **New Game+ "Ironclad" Campaign** with exclusive reward paint/topper.
  - `[ ]` Add **Field Manual / Enemy Dossiers** unlocked by defeating each enemy/boss (with stats + funny lore note).

---

## 4. Hero Tank Model, Visual Upgrades & Customization *(P0 — Player Fantasy)*
- **Current state:** Procedural hull, tracks, wheels, turret, barrel + `MK I → APEX IV` upgrade kits + 6 paints + 5 toppers.
- **Why Steam ignores it today:** Tanks still look slightly boxy/clean-plastic instead of charmingly tactile miniature military machines; moving parts lack fine secondary motion.
- **Perfection target:**
  - `[ ]` Upgrade **hero tank proportions & bevel detail**: sculpted sloped glacis, hatch rim, rear exhaust puff pipes, tow hooks, fender mudflaps, and subtle panel-seam texture map (worn edges + painted matte finish + subtle AO!).
  - `[ ]` Add **secondary motion & life**: rotating tread wheel spokes, antenna spring sway when turning/braking, exhaust smoke chugs on throttle, glowing headlights that actually **cast light cones during Blackout/Arctic stages**.
  - `[ ]` Make **all 4 `MK` tiers unmistakably distinct** from **every camera angle** (especially Top-Down & Cockpit!): distinct barrel silhouette inside 1st-person Cockpit view!
  - `[ ]` Add **chassis choices** in the Hangar (*Balanced*, *Speed Scout*, *Heavy Brawler*, *Hover-Skiff*) that genuinely change playstyle + silhouette.
  - `[ ]` Upgrade Paint Jobs with **two-tone livery + decal patterns** (shark teeth, racing stripes, camo, hazard chevron, retro pixel-gold) so customization feels awesome to share in screenshots.

---

## 5. Enemy Roster, Readability & AI Behavior *(P0 — Combat Quality)*
- **Current state:** 9 types (`scout`, `fast`, `sniper`, `mortar`, `heavy`, `shielder`, `engineer`, `convoy`, `boss`), basic directional grid patrol.
- **Why Steam ignores it today:** Enemies sometimes wander aimlessly, bunch up, or turn into walls repeatedly; silhouettes of `scout`/`sniper`/`engineer` can feel too close in Top-Down.
- **Perfection target:**
  - `[ ]` **Distinct top-down & 3D silhouettes** for every class (flashing red turret strobe on bonus carriers, green rotating wrench-cross on Engineers, glowing blue shield arc on Shieldbearers, long dual-rail laser sight on Snipers!).
  - `[ ]` **Smarter tactical AI**: basic A*/lane-flow pathing toward HQ or flanking lanes so enemies don't spin blindly against steel walls.
  - `[ ]` **Clear attack telegraphs**: Snipers flash a thin **warning laser line** for 0.6s before firing; Mortars show crisp shrinking impact ring + shadow; Shieldbearers briefly drop/raise shields on recoil; Engineers display a visible **tethered green repair beam** to their target!
  - `[ ]` **Fairness & Spawn Polish**: never spawn behind the player's blind spot without an audio cue + rising beacon; enemies never shoot straight through their own allies unfairly.
  - `[ ]` **Comedic enemy behaviors**: damaged Scouts momentarily hesitate; Engineer panics briefly when its heal target explodes.

---

## 6. Bosses — Visuals, Multi-Phase Mechanics & Killcam *(P0 — Memorability)*
- **Current state:** 10 named bosses with 4 shared silhouette kits (`shoulders`, `spikes`, `coil`, `wings`), Phase 2 at 50% HP, and unique special powers.
- **Why Steam ignores it today:** Several bosses reuse similar bodies and Phase 2 feels like a stat bump rather than a dramatic theatrical encounter.
- **Perfection target:**
  - `[ ]` Give every single boss a **unique color/material/silhouette identity** + custom **intro animation** (crashing down onto the arena or rolling through the northern gate with dust clouds!).
  - `[ ]` Give every boss **telegraphed glowing weak-points** (e.g., open thermal vents during Phase 2 taking ×1.5 damage!).
  - `[ ]` Ensure **Phase 2 genuinely changes the attack pattern** (e.g., sweeping laser arcs, shrinking mine rings, summoning Engineers, igniting forest strips).
  - `[ ]` Add a **1.5s Boss Defeat Slow-Mo Killcam** (time-scale drops to `0.25×`, camera zooms gently toward the exploding boss, flying turret hatch, shower of golden bolts & Boss Core!).
  - `[ ]` Ensure **Boss balance** feels fair and learnable in **all 4 camera modes** (especially Top-Down and 1st-Person Cockpit!).

---

## 7. Weapons, Arsenal Synergy & Balance *(P0 — Core Loop Fun)*
- **Current state:** Primary Cannon (Lv1–4) + 8 secondary weapons (`SCATTER`, `LASER`, `ROCKETS`, `MORTAR`, `FLAME`, `CRYO`, `TESLA`, `MINES`) regenerating passively.
- **Why Steam ignores it today:** Starting with ALL 8 weapons unlocked on Stage 1 hurts progression excitement AND makes ammo/dock slightly noisy. Synergies exist conceptually (Cryo+Water, Flame+Forest, Tesla+Water) but need punchier visual/audio clarity.
- **Perfection target:**
  - `[ ]` **Unlock & Equip Progression**: Start Campaign with `SCATTER` + `MORTAR`, unlock the rest through missions/Hangar **OR** let players toggle *"All Arsenal (Arcade)"* vs *"Campaign Loadout (Pick 3–4 equipped slots)"* — cleaner HUD + real buildcraft!
  - `[ ]` **Elemental Terrain & Enemy Combos** with crisp callouts:
    - `CRYO + LASER/SHELL` → **SHATTER!** (×2 damage!)
    - `FLAME + CRYO` → **THERMAL SHOCK!** (steam blast + AoE!)
    - `TESLA + WATER` → **CHAIN CONDUCT!** (jumps along entire river tile!)
    - `MORTAR + BARREL` → **MEGA DETONATION!**
  - `[ ]` **Distinct Visual Signatures**: flickering volumetric flame tongues, icy crystal shards, jagged multi-segment lightning bolts (instead of straight cylinders!), whistling mortar arcs with ground shadows, smoke-trailing curved homing rockets.
  - `[ ]` **Weapon Upgrade Ranks** in the Hangar (e.g., wider scatter, longer laser, +1 mine max, bigger napalm spread).
  - `[ ]` Rebalance **primary vs. secondary** so primary Cannon always feels crisp, punchy, and essential—not overshadowed by spamming right-click.

---

## 8. Movement, Cameras, Cockpit & Game Feel ("Juice") *(P0 — #1 Retention Factor)*
- **Current state:** 4 camera modes (`CLASSIC TOP`, `TACTICAL 3D`, `3RD-PERSON`, `1ST-PERSON` Cockpit), damped `turnVel`, tighter `0.34` radius, input buffering, dual gamepad API.
- **Why Steam ignores it today:** Even small camera jitters, stiff impacts, or awkward `3RD-PERSON` / `1ST-PERSON` reverse-steering feel instantly trigger *"clunky controls"* negative Steam reviews.
- **Perfection target:**
  - `[ ]` **True Tank Feel & Juice**:
    - Ejected spinning **brass shell casings** bouncing off stone tiles.
    - **Persistent faded tread tracks** stamped on dirt, snow, and sand!
    - Crisp micro **hitstop**, directional **camera kick** opposite recoil direction, and **real gamepad rumble** wired to firing, taking armor hits, dashes, EMP, and explosions!
  - `[ ]` **Camera Perfection**:
    - `CLASSIC TOP`: zero drift, crisp framing across 16:9, 16:10 (Steam Deck!), and ultrawide.
    - `TACTICAL 3D`: subtle dynamic framing that always keeps Eagle HQ and nearby threats cleanly visible.
    - `3RD-PERSON`: **collision-aware camera pull-in** (never clips inside brick walls!), intuitive reverse steering toggle, optional mouse-look turret.
    - `1ST-PERSON COCKPIT`: **diegetic armored steel hatch**, **visible periscope rivets**, **weapon-specific barrel model** (flamethrower nozzle, twin rail cannon, cryo tube!), subtle suspension bob, live hit-direction flash arcs around the reticle!
  - `[ ]` **Input Polish**: coyote turn buffer on tight corridors, instant crisp `R` quick-restart, seamless hot-swapping between **Keyboard+Mouse** and **Controller** without touching menus.

---

## 9. Arena Terrain, Physics & Environmental Storytelling *(P1 — World Alive)*
- **Current state:** `17×17` grid with Brick, Concrete (2-HP), Steel, Forest (burning!), Water (Cryo-freezable!), Bridges (destructible!), Ice, Red Barrels, Repair Pad, Supply Crates, Craters, Lava Vents, outer biome diorama.
- **Why Steam ignores it today:** Outer scenery uses simple geometric shapes; destructible props are only identical plain brown crates; wall chipping doesn't show cracked damage textures or lingering rubble piles.
- **Perfection target:**
  - `[ ]` **Cracked / Damaged Visual States**: Concrete visibly cracks on hit 1; Bridges visibly splinter before collapsing; charred forest stumps remain after burning.
  - `[ ]` **Persistent Low Rubble Decals** where bricks shatter (visual history of the battle without blocking movement!).
  - `[ ]` **Rich Destructible Storytelling Props**: *Propaganda Billboards*, *Tiny Parked Yard Trucks*, *Sandbag Barricades*, *Radio Antennas*, *Traffic Cones*, *Ammo Depots* (shoot for instant +3 ammo!).
  - `[ ]` **Outer Biome Life**: moving clouds/shadows, drifting snow in Arctic, rising ember motes in Volcano, fireflies/pollen in Jungle, rippling caustic water reflections, waving banners/flags on outer towers, distant convoy silhouettes.
  - `[ ]` **Zero Camera-Blocking Clutter**: outer landmarks never obscure sightlines from any camera angle.

---

## 10. Art Direction ("Polished Yet Vintage") & Shaders *(P0 — Screenshot Value)*
- **Current state:** Custom WebGL2 forward renderer with 2048×2048 PCF shadows, hemisphere + sun + 8 point lights, rim lighting, procedural canvas textures.
- **Why Steam ignores it today:** Steam store screenshots must look **intentional, cohesive, and handcrafted**—avoid raw untextured primitives and flat solid colors (`[0.24, 0.58, 0.26]`).
- **Perfection target:**
  - `[ ]` **Cohesive "Tactile Painted Toy-Diorama" Material Pass**: add subtle **procedural normal/bump feel, edge wear, grime/AO gradients, and matte painted-metal textures** to tanks, Eagle HQ, barrels, trees, rocks, and bridges so NOTHING looks like a flat untextured solid color!
  - `[ ]` **Lighting & Color Grading Polish**: warm key vs. cool shadow contrast, soft contact-shadow discs directly under every tank & crate (grounds objects instantly!), subtle **screen-space vignette & bloom-like glow halos** around lasers/explosions/headlights.
  - `[ ]` **Headlight Light Cones** visible on the ground during **Arctic Nightfall** & **Power Outage Blackout** events!
  - `[ ]` **Optional "Vintage CRT / Retro Filter" Toggle** (subtle scanlines + phosphor warmth + crisp pixel scaling option) in Settings → Video so players can dial the vintage vibe!
  - `[ ]` **Dynamic Weather Particles**: gentle falling snow (Arctic), windblown sand (Desert), rising ash/sparks (Volcano), misty rain/spores (Jungle).

---

## 11. Sound Effects, Foley, Stereo & Adaptive Music *(P0 — Emotional Punch)*
- **Current state:** Procedural Web Audio synth with 3 packs (`MODERN 3D`, `8-BIT NES`, `SCI-FI PLASMA`), compressor, global auto-unlock, per-category toggles, basic pulse beat.
- **Why Steam ignores it today:** Even good Web Audio oscillators sound noticeably "thin / browser-y" compared to punchy layered Foley + real musical tracks. And sound needs spatial placement!
- **Perfection target:**
  - `[ ]` **Stereo Spatial Panning (`StereoPannerNode`)** + distance attenuation so explosions on the left actually hit your left ear!
  - `[ ]` **Richer Layered Weapon & Impact Foley**: metallic shell-casing clinks, heavy cannon low-end sub-punch, crackling brick cascade, screeching armor ricochet, hydraulic turret whine, whistling incoming mortar!
  - `[ ]` **Real Multi-Stem Original Music** (upgrade beyond simple pulse beat):
    - *Title Theme* (warm heroic toy-brass/synth march)
    - *Combat Calm / Combat Intense* (seamless crossfade when HQ is threatened or wave intensifies)
    - *Boss Theme* (heavy driving industrial/chiptune showdown!)
    - *Hangar Theme* (chill groovy garage wrench loop!)
  - `[ ]` **Distinct Audio Telegraphs** (you should be able to recognize a Sniper lock, Mortar whistle, Convoy spawn, and Low HQ warning with your eyes closed!).
  - `[ ]` **Per-Event Audio Polish**: mute/ducking smoothly on Pause, clean fade-out on Game Over, instant live preview on every Pack & Category toggle.

---

## 12. Economy, Salvage Loop & Hangar Progression *(P1 — Addictiveness)*
- **Current state:** Scrap/Cells/Cores drop magnetically; Hangar has 5 permanent upgrades, 6 paints, 5 toppers, live rotating 3D tank turntable.
- **Why Steam ignores it today:** Economy numbers haven't been playtest-tuned across all 10 stages; there are no weapon-specific upgrade trees, chassis swaps, or visual wrench/spark feedback when buying parts.
- **Perfection target:**
  - `[ ]` **Tune Full 10-Stage Economy Curve**: player earns meaningful upgrades after *every single stage* (never stuck grinding, never maxed out on Stage 3!).
  - `[ ]` **Juicy Hangar Feedback**: buying an upgrade drops a **spark shower + hydraulic bolt sound + camera push-in** on the upgraded part of the 3D tank!
  - `[ ]` **Base / Eagle HQ Upgrades**: visual upgrades directly on the Eagle pedestal (auto-defense mini-turret, emergency blast ring, reinforced stone-to-steel moat!).
  - `[ ]` **Unlockable Synergy Modules** (1–2 equippable passive perks bought with Boss Cores, e.g., *"Magnet Coil"*, *"Reactive Plating"*, *"Scavenger Bonus"*, *"Cryo-Tipped Shells"*).
  - `[ ]` **Reset Progress / Multiple Save Slots** option (crucial for Steam replayability & family PCs).

---

## 13. Game Modes, Challenges & Replayability *(P1 — Hours of Play)*
- **Current state:** Campaign (10 ops), Endless Survival (wave escalation + best record), 2P Split-Screen, Online Co-op prototype, Custom Map.
- **Why Steam ignores it today:** Great foundation—adding **3-Medal Challenges** and **Roguelite Upgrade Drafts** turns a 2-hour game into a **20-hour Steam addiction**.
- **Perfection target:**
  - `[ ]` **3-Medal Mastery per Campaign Stage**:
    - Medal 1: *Clear the Sector*
    - Medal 2: *Zero Lives Lost* (or *Eagle Walls Intact*)
    - Medal 3: *Bonus Feat* (e.g., *2 Barrel Chain-Kills*, *Beat Under 2:30*, *Defeat Golden Convoy*)
  - `[ ]` **Survival "Draft" Perk Choice Between Waves**: every 2 waves, pick **1 of 3 wild roguelite cards** (*"Ricochet Shells +2"*, *"Enemies Explode on Death"*, *"Double Salvage"*, *"Spawn Ally Drone"*, *"Eagle Fires Lasers"*).
  - `[ ]` **Boss Rush Mode** (unlocked after Campaign): fight all 10 Commanders back-to-back with speedrun timer!
  - `[ ]` **Difficulty Selector** (*Standard*, *Veteran*, *Ironclad*) with clear score/salvage multipliers (`1.0×`, `1.25×`, `1.6×`).

---

## 14. Menus, HUD, Onboarding & Typography *(P0 — First 30 Seconds)*
- **Current state:** Sleek full-bleed left-rail Title Menu, Campaign briefing modal, Hangar right-drawer, ultra-slim non-intrusive HUD, tabbed Settings/Controls/Audio/Codex modal.
- **Why Steam ignores it today:** Every menu should feel **one cohesive game engine UI** (consistent fonts, animation timings, subtle sound feedback, zero raw HTML checkboxes/selects!).
- **Perfection target:**
  - `[ ]` **Zero Default Browser Controls**: style every slider, checkbox, scrollbar, dropdown, and focus ring custom to match the brushed-steel & amber aesthetic!
  - `[ ]` **Cohesive Typography**: bundle clean self-hosted retro-tactical display + monospace fonts (no falling back to mismatched OS fonts!).
  - `[ ]` **Playable First-30-Seconds Onboarding**: Stage 1 opens with crisp subtle **diegetic floor glyphs / prompt pills** (*Move*, *Shoot Barrel*, *Collect Scrap*, *Defend Eagle*) that vanish once performed—zero wall-of-text tutorial!
  - `[ ]` **Crisp Screen Transitions**: smooth fade/wipe between Menu → Briefing → Stage → Hangar → Next Stage.
  - `[ ]` **Low-HP & HQ-Danger Peripheral Feedback**: subtle pulsing edge vignette when HQ is attacked or player hits 1 Armor HP (readable even in chaotic fights!).
  - `[ ]` **Clean Pause Menu** with one-click *Resume*, *Restart (`R`)*, *Hangar (view)*, *Settings*, *Return to Title*, and current Mission Objective reminder.

---

## 15. Map Editor & Steam Workshop Foundation *(P2 — Long-Tail Community)*
- **Current state:** Functional `17×17` click/drag editor with 11 brushes, biome/boss pickers, Save/Load, Export/Import JSON, and instant Play.
- **Why Steam ignores it today:** Missing quality-of-life tools that make map builders fall in love.
- **Perfection target:**
  - `[ ]` Add **Mirror Symmetry toggles** (`X-Mirror`, `4-Way Mirror`) so creating balanced classic fortresses takes 15 seconds!
  - `[ ]` Add **Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)**, **Fill**, and **Randomize Base** buttons.
  - `[ ]` Add **Wave & Enemy Roster editor** + **Map Title / Author / Description** metadata (maps 1:1 to Steam Workshop!).
  - `[ ]` Add **Shareable Short Map Code** (compact base64 string) + **Multiple Saved Custom Maps Gallery** with thumbnails!

---

## 16. Split-Screen & True Online Co-op (Steam P2P Relay) *(P1 — Party Appeal)*
- **Current state:** Working WebGL2 side-by-side Split-Screen 2P with independent cameras + `NetworkAdapter` lobby prototype using `BroadcastChannel`.
- **Why Steam ignores it today:** Split-screen needs per-player HUD polish, and `NetworkAdapter` currently syncs inputs but doesn't yet run full client-side snapshot rendering + prediction.
- **Perfection target:**
  - `[ ]` **Split-Screen Polish**: separate **mini weapon/ammo/HP bar** docked cleanly inside each player's own viewport half (P1 left, P2 right) + shared boss bar centered across top!
  - `[ ]` **Independent Camera Toggle per Player** in Split-Screen (`P1` in Cockpit while `P2` plays 3rd-Person or Top-Down!).
  - `[ ]` **Full Client Snapshot Renderer + Interpolation** inside `NetworkAdapter` (so Tab 2 literally plays and renders the live host match cleanly across `BroadcastChannel` — ready to swap transport to `ISteamNetworkingSockets`!).
  - `[ ]` **Steam Remote Play Together** compatibility verified with dual gamepads & shared Top-Down view.
  - `[ ]` **Revive Mechanic** in Co-op: drive next to a downed ally's wreck for 2s to field-revive them! (Hugely fun & addictive teamwork!)

---

## 17. PC / Steamworks Standards & Accessibility *(P1 — Launch Hygiene)*
- **Current state:** Zero-dependency HTML/JS/WebGL2 web build with `localStorage` persistence and keyboard/mouse/gamepad input.
- **Why Steam ignores it today:** Browser-only saves/windows don't cut it for Steam PC buyers or Steam Deck.
- **Perfection target:**
  - `[ ]` **Video & Performance Menu**: Fullscreen/Borderless toggle, Resolution Scale (`50%–150%`), Shadow Quality (`Off/Med/High`), FPS Cap (`60/120/144/Unlimited`), CRT Filter toggle, Screen Shake slider (`0%–100%`), Live FPS counter toggle.
  - `[ ]` **Accessibility Suite**: Colorblind-safe enemy/team palette presets, high-contrast projectile outlines, toggleable flash reduction, scalable UI size (`100%–125%` for Steam Deck!), persistent radio subtitles.
  - `[ ]` **Controller Glyph Auto-Swap**: auto-detect Xbox / PlayStation / Steam Deck / Keyboard and update every prompt pill (`SPACE` → `A`, `R-CLICK` → `RT`, etc.).
  - `[ ]` **Native Desktop Packaging Plan**: wrap inside **Tauri** or **Electron + `steamworks.js`** with:
    - Steam Cloud saves (replacing plain `localStorage`)
    - 25–35 fun **Steam Achievements** (*"Quack Ops"* — beat a boss wearing the Tactical Duck; *"OSHA Compliant"* — blow up 3 barrels at once; *"Cold Crossing"* — cross a Cryo Ice Bridge!)
    - Steam Leaderboards (Survival Best Wave / Best Time, Campaign Speedrun)
    - Rich Presence (*"Fighting FROST TITAN — OP-03"*)

---

## 18. Steam Demo, Polish Gate & Anti-Slop Audit *(P2 — Launch Success)*
- **Current state:** Prototype build still mid-iteration.
- **Perfection target:**
  - `[ ]` **30-Minute Playtest Critique**: play all 10 missions end-to-end (plus Survival Wave 10+) specifically hunting dead air, unfair hits, boring maps, weird sounds, or ugly frames.
  - `[ ]` **Zero Console Warnings / Zero Frame Hitches / Zero Unstyled UI**.
  - `[ ]` **Next Fest Demo Slice**: tightly polished OP 01–03 + Hangar + Survival + 2P Split-Screen ending on a clear *Wishlist* screen.
  - `[ ]` **Store Page Readiness Check**: crisp 5-second gameplay hook for trailer, 6 iconic biome/boss/cockpit screenshots, clear genre tags (*Action, Arcade, Tank, Co-op, Local Split-Screen, Retro, Destructible*).

---

## Recommended Work Order (One Component at a Time!)

1. **Pass 1 — Section 10 (Art Direction & Tactile Materials)** + **Section 4 (Hero Tank & Upgrade Craft)** — *instant screenshot leap!*
2. **Pass 2 — Section 11 (Rich Foley, Stereo Panning & Real Adaptive Music)** — *instant game-feel leap!*
3. **Pass 3 — Section 8 (Movement, Juice: Tread Marks, Shell Casings, Rumble, Camera Wall Pull-in & Cockpit Craft)** — *fixes every "clunky" critique!*
4. **Pass 4 — Section 5 & 6 (Enemy Readability, Telegraphs, Smarter AI & Boss Killcam/Intro)** — *makes combat unforgettable!*
5. **Pass 5 — Section 7 & 12 (Weapon Synergies, Hangar Economy Tuning, Chassis & Eagle Upgrades)** — *locks in the addictive loop!*
6. **Pass 6 — Section 1, 2, 3 & 14 (Original IP Polish, Commander Portraits/Humor, Onboarding, Custom UI Controls)** — *gives the game real soul & removes every "AI/browser" tell!*
7. **Pass 7 — Section 13, 15, 16, 17 & 18 (Roguelite Survival Drafts, 3-Medal Challenges, Co-op Revive + Full Net Sync, Video/Accessibility Suite & Tauri/Steamworks Package)** — *ships Steam-ready!*

---

### Ready to start?
Reply with which section number you want to tackle first (recommended: **#10 Art Direction & Shaders** or **#11 Sound & Adaptive Music**), and we will refine it ruthlessly until we both sign it off `[x]`.
