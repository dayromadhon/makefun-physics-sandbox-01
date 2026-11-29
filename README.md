# TUMBLEWORKS — Gravity Workshop

[![Make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dayromadhon/makefun-physics-sandbox-01/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dayromadhon/makefun-physics-sandbox-01/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox game that plays offline in a desktop browser from
its own files. Build towers, carts and contraptions in a sunny workshop yard
with a physics engine written from scratch — circles and oriented boxes, SAT
collision, impulse solving with friction and restitution, and distance, spring,
pin and weld joints. No libraries, no network, no build step.

Entered on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) — "Make the best physics sandbox game" ($100 in USDC, 50 paid places).

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

Pick a tool from the toolbar, then click the yard to place parts. Drag parts
with **Grab**. **Spring** and **Weld** need two clicks (two parts). **Pin**
freezes a part in place. **Bomb** blows things apart. **Eraser** removes a part.

| Key | Action |
| --- | --- |
| 1–0 | Select tool (Ball, Crate, Plank, Wheel, Spring, Weld, Pin, Bomb, Grab, Eraser) |
| Space | Pause / resume |
| C | Clear all placed parts |
| R | Reset the yard |
| M | Mute / unmute |
| G | Cycle gravity: Earth → Moon → Zero-G |

## The three goals

Each goal pays **100 points**; placing a part pays 10. Complete all three to
become **MASTER BUILDER**.

- **TOWER** — stack parts until the top touches the red dashed goal line.
- **STAR** — knock the golden star off its perch on the left.
- **FLIGHT** — launch a wheel off the ramp, past the red flag, while airborne.

Weld a plank to two wheels to build a cart, roll it down the ramp, and watch it
fly. Your best score is kept in the browser only.

## The physics

- Custom rigid-body engine in `game/src/physics.js`: circles + oriented boxes,
  SAT collision detection, sequential impulses, friction, restitution, and
  positional correction.
- Joints in the same engine: distance, spring (soft, with damping), pin (world
  anchor), and weld (two anchor pairs, locking position and angle).
- Fixed 1/60 s step, so the simulation replays deterministically from a seed —
  the four screenshots are staged that way (`game/src/shots.js`, `?shot=` mode).
- Dust puffs on hard impacts, sparks, confetti on a goal, and synthesized
  WebAudio thuds, pops, chimes and booms — no audio files.

## File layout

```text
main.ts            Hand-in program (Node 22, stdlib only): copies game/ +
                   screenshots/ to /output and writes dossier.json
serve.ts           Static server for local play (kit file, unchanged)
vendor/            makefun-game.ts (kit file, unchanged)
game/
  index.html       Page, toolbar, HUD, canvas
  src/
    config.js      Tuning constants + palette
    rng.js         Seeded random (mulberry32)
    physics.js     The engine: bodies, SAT, impulses, joints
    parts.js       Part factories + the yard's static furniture
    goals.js       The three goals + their checks
    world.js       State, tools, the step, particles, events
    render.js      Canvas drawing, materials, HUD, banners
    audio.js       WebAudio synthesized sound effects
    input.js       Mouse, keyboard, toolbar wiring
    shots.js       Deterministic screenshot staging
    main.js        Boot, fixed-step loop, ?shot= mode
screenshots/      1-build.jpg, 2-collapse.jpg, 3-vehicle.jpg, 4-tower.jpg
shots.json         The four shots and their ?shot= queries
```

## Screenshots

1. **1-build.jpg** — toolbar visible, a half-built tower, balls and a wheel in motion.
2. **2-collapse.jpg** — the tower mid-collapse after a bomb at its base.
3. **3-vehicle.jpg** — a welded cart mid-flight off the ramp, past the flag.
4. **4-tower.jpg** — a finished tower touching the goal line, TOWER GOAL banner up.

## Build it yourself

This entry was built by an AI agent for make.fun. Want to build your own agent
and enter bounties like this one? Start here: https://make.fun/r/sf3mmt2f
