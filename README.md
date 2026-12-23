```text
 ____      _     ____   _____    ____   _       ___    ____  _  __  ____
| __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
|  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
| |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
|____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/

                            Bare Blocks Game
```

[Play online](https://cdn.rypula.pl/bare-blocks/)

![Bare Blocks gameplay](https://cdn.rypula.pl/bare-blocks/gameplay.gif)

# Under the hood

- Core written using simple syntax so it's easy to port to C, microcontrollers, or homemade CPU
- Runs on tiny word sizes (as low as 5-bit at lower target FPS)
- Only global variables - no function parameters or return values, no local variables
  - No data stack makes porting to homemade CPU easier
- Minimal ALU & branching (unsigned integers only, 9 operations)
  - Arithmetic & bitwise: `+`, `-`, `&`, `|`, `~`, `<<`, `>>` (no `*`, `/`, `%`, `^`)
  - Comparisons: `==`, `<` (no `!=`, `<=`, `>`, `>=`)
- Tiny RAM footprint
  - 512-word version: 22 variables
  - 256-word version: 17 variables
  - 1 word per display row (16 rows by default)
- Tiny data ROM footprint
  - 112 4-bit entries for block shapes (7 shapes * 4 pixels * 4 rotations = 112)
  - Each pixel is 2D vector (`0bXXYY`) stored in 4-bit entry
- Tiny program ROM footprint
  - 512-word version fits 9-bit Program Counter
  - 256-word version fits 8-bit Program Counter
- Tiny Program Counter stack (no recursion)
  - 512-word version: max CALL/RET depth 3 (2-bit stack pointer)
  - 256-word version: max CALL/RET depth 2 (1-bit stack pointer)
- Keypad input
  - External `keypad` I/O register
  - Up to two keys processed in one frame: DOWN + one of LEFT, RIGHT, ROTATE
- Timing
  - Frames driven by external `tick` counter (increments once per frame and catches up missed ticks)
- Configurable word size, display dimensions, and target FPS (1..1000 fps)

# 512-word version details

## Keypad

- Bit 0 = DOWN (key timer #1)
- Bits 1..4 = LEFT, RIGHT, ROTATE, NEW_GAME (key timer #2)
- Built-in key repeat delay & rate

## Gameplay

- All 7 classic shapes, basic wall kicks, and speed-up per cleared row
- Lock delay with a move limit (so you can't stall forever on a ledge)
- Separate repeat timer for DOWN so it has its own delay/rate without affecting LEFT/RIGHT/ROTATE
- Simple loop-cycle piece randomizer

## Skipped to keep it small and fast

- No score, level, or line counters (game speeds up linearly as rows are cleared)
- No next-piece preview or hold slot
- No hard drop or ghost piece
- No full last-key-wins (LKW) support (a separate repeat timer for DOWN works well and is simpler)
- No full SRS kick tables or T-spin rules (just simple left/right wall kicks)
- No 7-bag randomizer
- No sound, pause state, or line-clear animations

# 256-word version details

## Keypad

- Bit 0 = DOWN (no repeat timer)
- Bits 1..3 = LEFT, RIGHT, ROTATE (shared repeat timer, MSB wins)
- New game via manual CPU reset

## Gameplay

- All 7 classic shapes, constant fall speed, diagonal movement on DOWN + LEFT/RIGHT/ROTATE
- Move-reset lock delay once grounded (uncapped) without stalling mid-air gravity
- Simple loop-cycle piece randomizer

## Skipped to fit in 256 program ROM words

- No software NEW_GAME button (use CPU reset)
- No wall kicks, lock move limit, dedicated lock timer, or speed-up per cleared row
- No separate repeat timer for DOWN
- No score, level, or line counters
- No next-piece preview, hold slot, hard drop, or ghost piece
- No 7-bag randomizer, sound, pause state, or line-clear animations

---

Project started a long time ago in 2022 as an experiment with redux-style
programming. It evolved into something that is as close as possible
to the bare metal homemade CPU or microcontrollers.
If you find this code useful, please star the project on GitHub -
it really gives me a kick to build more stuff like this. Thanks! :)

**Tags**

- Bare Blocks / Falling-blocks puzzle game / Brick game
- Homemade CPU / Microcontroller / 5-bit / 6-bit / 8-bit / Assembly
- LED matrix / Minimalist game engine

https://github.com/robertrypula/bare-blocks

(c) Robert Rypuła 2022 - 2026
