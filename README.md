# bullSHIFT

An arcade 2D fighting game made for **GitHub Game Off 2026** (theme: SHIFT). You fight with a single key — **Shift**: tap to punch and chain combos, hold to block. Junk keeps falling from the sky, and the arena *shifts* right in the middle of a round.

▶ **Play in the browser:** https://storaged.itch.io/bullshift

## Running locally

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # type check + build into dist/
npm run preview  # preview the production build
```

Stack: PixiJS 8 + TypeScript + Vite 4.5. Vite 4.5 was chosen because it runs on Node 16; if you upgrade to Node 18+, you can bump Vite to the latest version.

## Controls

| | Left fighter | Right fighter |
|---|---|---|
| Walk | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Punch / combo | tap Left Shift | tap Right Shift |
| Block | hold Left Shift (> 0.25 s) | hold Right Shift |

Esc — pause (Q — back to menu) · M — all sound · N — music · V — announcer voice · F — fullscreen · L in the menu — language (7 languages).

**Combos chain:** every tap hits immediately, and further taps within 0.38 s continue the string: jab 4 → double (+5 = 9) → body kick (+7 = 16) → roundhouse kick (+9 = 25, knockback and 0.6 s of helplessness).
**Standalone kicks:** crouch + tap — sweep (hits the legs, 6 damage, knocks down; only a jump avoids it), in the air + tap — flying kick (7).
**A match is best of 3 rounds:** HP is restored between rounds, and every round takes place in a new random arena (the first one is random too). With draws, there are at most 5 rounds.
The jab and the double hit the head, so crouching dodges them. Combo hits land on the body, the power hit covers the whole body.

## What's inside

- **Items** (one parachutes into the center every 4–7 s): medkit, damage ×2, speed, poison (looks almost like a medkit), sticky key (affects the enemy), dynamite ("hot potato": touch the enemy to pass it), mine.
- **15 arenas** (they change every 15–20 s, the first change happens at 8–10 s), each with its own fighting rules (`mods` in `src/battle/arenas.ts`); the rule is shown under the arena name:
  | Arena | Rules |
  |---|---|
  | City | rush hour: items drop twice as often, up to 3 on the field |
  | Ice | slippery; frozen hands punch slower (wind-up ×2.4, a combo string takes ~1.6× longer), frost puffs from the fists, bluish fighters |
  | Darkness | you can only see around the fighters; hits deal 25% more damage |
  | Moon | low gravity; knockback ×1.5, every hit launches |
  | Mirror | left ↔ right; 25% of the damage is reflected back at the attacker |
  | Wing | you can knock the enemy off (−25 HP, they float back down on a parachute), wind gusts, knockback ×1.3 |
  | Volcano | lava geysers: the spot lights up 0.9 s in advance, then −12 HP and a launch (the bot runs away) |
  | Circus | the floor is a trampoline: everything bounces, jumps go higher |
  | Factory | a conveyor belt drags you at 130 px/s and reverses every 5–7 s ("REVERSE!") |
  | Deep | underwater: walking ×0.7, slower punches, knockback ×0.7, floaty jumps, bubbles |
  | Magnet | the fighters are pulled toward each other, with an electric arc between them |
  | Casino | every hit is a lottery: damage ×0.5 … ×3 ("JACKPOT!") |
  | Sewer | toxic stench: everyone loses 1.2 HP/s (down to 1 HP — you have to finish with a hit), drips from the pipes, green fumes |
  | Neon Beach | sunset, palm trees, synthwave; every 3.5–7 s a sports car races along the road (horn and "⚠" 1 s ahead) — don't jump and you take −15 HP and get knocked back. The bot jumps with an 85% chance |
  | Bull Farm | a joke on the title: cow pats on the floor (slippery, they slide you forward, "EW!"), birds drop "gifts" (−6 HP and 2.5 s of slowdown; a miss leaves a new cow pat, up to 7) |

  Every arena has its own music theme (17 tracks in `src/core/music.ts`).
  - **Airplane wing**: the floor is only on the wing, and you can push the enemy off. Whoever falls loses 25 HP and floats back down on a parachute. Every 6–9 s a gust of wind pushes both fighters toward the edge (half as strong while blocking). The bot tries not to fall off.
  - **Swap**: every 18–30 s the fighters swap places (with a 0.7 s warning: a glitch on the fighters and ⇄). Settings are the `SWAP_*` constants in `battleScene.ts`.
  - **The announcer voices everything** (`sfx.say(text, prio)`): "Fight!", "Double!/Combo!/POWER!" (only on hits), "Blocked!", "Dodged!", every item pickup ("Health!", "Double damage!", "Speed up!", "Poisoned!", "Sticky keys!", "Hot potato!", "Pass!", "Boom!", "Mine!"), "Swap!", "Overboard!", "Wind!", "Ten seconds!", "K.O.!/Time!", the match result ("You win!", "Player one wins!", "Perfect!"), fighter select ("Choose your fighter!", names, "Let's go!"). Priorities: important lines interrupt minor ones, minor ones don't queue up, frequent phrases have a cooldown. V — voice on/off.
  - When the arena changes, a deep male voice says "Bull… SHIFT!" using the browser's built-in speech synthesis (`sfx.announce()`); the voice is picked from the system voices (Ralph on macOS, Microsoft Guy/David on Windows, Google UK English Male in Chrome).
  The arena change is a glitch transition (`pixi-filters` → `GlitchFilter`): the picture tears into shifted strips, the color channels split apart, the old and new backgrounds flicker through each other, digital blocks and scanlines flash on top, and the "SHIFT → …" caption glitches too. The filter is removed after the transition so the pixel art stays crisp.
- **Bot**: a state machine (approach, attack, block, go for an item, panic, hesitate, run away from dynamite). Difficulty is configured in `src/config.ts` → `BOT`.
- **Sound** — procedural WebAudio synthesis with no audio files (`src/core/sound.ts`):
  - every effect is built from layers (click + "body" + noise), with pitch variation so repeats don't sound identical;
  - stereo panning by fighter position, light reverb (the impulse is generated), a limiter on the output;
  - taps rise in pitch with every press (you can hear the combo), hits get louder with strength: jab < combo < power hit;
  - separate sounds for jump, landing, dodge, block, every item, the mine, the fuse, "Fight!", arena change, the last-5-seconds countdown, knockout, victory and defeat;
  - fighter "voices" on the select screen (short blips, each with its own timbre).
  M — sound on/off.
- **Music** — procedural chiptune (`src/core/music.ts`), also with no files:
  - a sequencer that schedules notes ahead of time; NES-style pulse waves (12.5 / 25 / 50 %), filtered bass, drums, arpeggios, pads, bells, echo;
  - tracks for the menu, fighter select and one per arena (City — driving E minor, Ice — bells, Darkness — Phrygian mode with echo, Moon — slow with pads, Mirror — fast in harmonic minor). When the arena SHIFTs, the track changes too;
  - each melody is generated from a "seed" in an A A′ B A form, so it's the same every time and sticks in your head. To change a track's theme, change its `seed` in `TRACKS`;
  - near the end of a fight (under 15 s left or someone below 30 HP) hi-hats, a kick and an octave double of the melody kick in; when paused the music is muffled, it ducks under explosions and fades out on a knockout.
  N — music on/off (remembered, like M).

## "More fighting" update

- Kicks: in the combo string (3rd and 4th hits), a sweep (crouch + tap) and a flying kick (jump + tap); 5 new poses for every fighter.
- Damage reduced by about 30% (a full string deals 25 instead of 36); on Normal and Hard the bot blocks more often, reacts faster, sweeps crouching opponents and attacks in the air.
- Rounds to 2 wins: "ROUND 1/2", "FINAL ROUND", round-win squares next to the HP bars, round score on the results screen.
- Every match and every round starts in a random arena.

## Final update

- Online mode removed (no more "Online — coming soon" button).
- **Bot difficulty** — Easy / Normal / Hard: on the fighter select screen, ← / → arrows or click, remembered (`BOT_PRESETS` in `config.ts`).
- **Match stats** on the results screen: hits, damage, best combo, blocked.
- **Beginner hint** in the very first fight (disappears after 9 s or 3 hits).
- **Fullscreen**: a button in the menu and the F key.
- Tab icon (`public/favicon.svg`), page description, and an `npm run zip` command for itch.io.

## Fighters and languages

- **5 fighters** with a select screen (after choosing the mode): Shifty, Bully, Jarona, Robo-Tab, Granny Caps. If both players pick the same one, the second gets an alternate palette. Against the bot, the bot picks at random.
- A new skin is a `Skin` object in `src/art/fighters.ts`: parts (`head`, `hairStyle`, `eyes`, `torso`) and a palette. Add it to the `SKINS` array and its `bio…` description to `src/i18n.ts`.
- **7 languages**: English, Русский, Українська, Español, Deutsch, Français, Português. Detected from the browser, switched with a menu button or the L key. Long strings shrink automatically (`fit()` / `maxWidth`).

## Art

All pixel art is generated by code at startup — there are no image files:

- `src/art/pixel.ts` — a mini engine: draw primitives pixel by pixel, auto-outline, turn the result into a texture with `nearest` filtering. One game pixel equals 3×3 screen pixels (`PIX`).
- `src/art/fighters.ts` — fighters are assembled from parts, with 15 poses each (stance, walk, jump, crouch, head and body punches, wind-up, power hit, block, "ouch"), each with a white flash for hits.
- `src/art/items.ts` — 7 items (with blink frames) and a parachute.
- Arenas are drawn as vectors and rendered at 1/3 scale with `nearest`, which gives them the pixel look.
- Font — Tiny5 (OFL), the `@fontsource/tiny5` package: full Cyrillic (Russian/Ukrainian) and extended Latin. (Pixelify Sans didn't work out: its Cyrillic is wonky.)

To see the whole pack, open `http://localhost:5173/?sheet` (← / → — fighter, Shift — alternate palette). The **P** key downloads a `bullshift-atlas.png` atlas with every fighter and palette (1 pixel = 1 pixel), which can be handed to an artist as a base for a hand-drawn redraw.

## Structure

```
src/
  config.ts            — all balance numbers (damage, timings, items, arenas, bot)
  i18n.ts              — UI text for all languages
  core/                — Pixi app and scenes, keyboard, sound, buttons
  battle/
    fighter.ts         — fighter: physics, Shift tap/hold, combos, block, rendering
    intent.ts          — "what's pressed" (shared format for a human, the bot and a future network mode)
    controllers.ts     — HumanController, BotController
    items.ts           — falling items
    arenas.ts          — arenas and their modifiers
    battleScene.ts     — the fight: hits, explosions, arena changes, HUD
    fx.ts              — particles, floating numbers, screen shake
  scenes/              — menu, mode select, "How to play", results
```

The right-side player is just a `Controller` (human or bot). There is no online mode and none is planned: the game is local 1 vs 1 and fights against the bot.

## Publishing to itch.io

```bash
npm run zip
```

This builds the game and puts `bullshift-itch.zip` next to it (`index.html` at the root of the archive, as itch.io requires; needs the `zip` utility, which macOS/Linux have by default).

1. On itch.io: Kind of project → **HTML**, upload `bullshift-itch.zip`, check "This file will be played in the browser".
2. Viewport size: 1280×720, enable "Fullscreen button" (the game also has its own fullscreen button and the F key).
3. Add a warning about Windows Sticky Keys (5× Shift) to the description.
4. Put the source code in a public GitHub repository (a jam requirement).

## Known issues

- **Windows**: pressing Shift five times in a row triggers the system Sticky Keys prompt. Turn it off in Windows settings; there's a warning on the "How to play" screen (worth repeating in the itch.io description too).
- On some keyboards, not every key combination of two players registers at the same time (a hardware limitation).
