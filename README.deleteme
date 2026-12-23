//  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
// | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
// |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
// | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
// |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                       Bare Blocks Game (512-word)
//
// Under the hood
//   - Core written using simple syntax so it's easy to port to C, microcontrollers, or homemade CPU
//   - Runs on tiny word sizes (as low as 5-bit out of the box)
//   - Only global variables - no function parameters or return values, no local variables
//       - No data stack makes porting to homemade CPU easier
//   - Minimal ALU & branching (unsigned integers only, 9 operations)
//       - Arithmetic & bitwise: +, -, &, |, ~, <<, >> (no *, /, %, ^)
//       - Comparisons: ==, < (no !=, <=, >, >=)
//       - Conditions optimized for a single JZ (jump-if-zero) instruction
//   - Tiny RAM footprint
//       - 22 variables
//       - 1 word per display row (16 row variables by default)
//       - $keypad and $tick I/O registers
//   - Tiny data ROM footprint
//       - 112 4-bit entries for block shapes (7 shapes * 4 pixels * 4 rotations = 112)
//       - Each pixel is 2D vector (0bXXYY) stored in 4-bit entry
//   - Tiny program ROM footprint
//       - Fits in 512 instructions (9-bit Program Counter)
//   - Tiny Program Counter stack (no recursion)
//       - 30 functions: 20 single-call (GOTO), 8 multi-call (CALL/RET), 2 entry points
//       - Max CALL/RET stack depth: 3 (fits a 2-bit PC stack pointer)
//             actionNewGame -> bDraw -> bPixelPrepare
//             updateFlagGrounded -> bIsColliding -> bPixelPrepare
//   - Keypad input
//       - Bit 0 = DOWN (key timer #1)
//       - Bits 1..4 = LEFT, RIGHT, ROTATE, NEW_GAME (key timer #2)
//       - Built-in key repeat delay & rate
//       - Up to two keys processed in one frame: DOWN + one of the other keys like LEFT, RIGHT, ROTATE
//   - Timing
//       - Frames driven by external $tick counter (increments once per frame; catches up missed ticks)
//   - Configurable word size, display dimensions, and target FPS (1..1000 fps)
//
// Gameplay
//   - All 7 classic shapes, basic wall kicks, and speed-up per cleared row
//   - Lock delay with a move limit (so you can't stall forever on a ledge)
//   - Separate repeat timer for DOWN so you can move diagonally in one frame
//   - Simple loop-cycle piece randomizer
//
// Skipped to keep it small and fast
//   - No score, level, or line counters (game speeds up linearly as rows are cleared)
//   - No next-piece preview or hold slot
//   - No hard drop or ghost piece
//   - No full last-key-wins (LKW) support (a separate repeat timer for DOWN works well and is simpler)
//   - No full SRS kick tables or T-spin rules (just simple left/right wall kicks)
//   - No 7-bag randomizer
//   - No sound, pause state, or line-clear animations
//
// Project started a long time ago in 2022 as an experiment with redux-style
// programming. It evolved into something that is as close as possible
// to the bare metal homemade CPU or microcontrollers.
// If you find this code useful, please star the project on GitHub -
// it really gives me a kick to build more stuff like this. Thanks! :)
//
// Tags
//   - Bare Blocks / Falling-blocks puzzle game / Brick game
//   - Homemade CPU / Microcontroller / 5-bit / 6-bit / 8-bit / Assembly
//   - LED matrix / Minimalist game engine
//
// https://github.com/robertrypula/bare-blocks
// (c) Robert Rypuła 2022 - 2026





//  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
// | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
// |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
// | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
// |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                       Bare Blocks Game (256-word)
//
// Under the hood
//   - Core written using simple syntax so it's easy to port to C, microcontrollers, or homemade CPU
//   - Runs on tiny word sizes (as low as 5-bit out of the box)
//   - Only global variables - no function parameters or return values, no local variables
//       - No data stack makes porting to homemade CPU easier
//   - Minimal ALU & branching (unsigned integers only, 9 operations)
//       - Arithmetic & bitwise: +, -, &, |, ~, <<, >> (no *, /, %, ^)
//       - Comparisons: ==, < (no !=, <=, >, >=)
//       - Conditions optimized for a single JZ (jump-if-zero) instruction
//   - Tiny RAM footprint
//       - 15 variables
//       - 1 word per display row (16 row variables by default)
//       - $keypad and $tick I/O registers
//   - Tiny data ROM footprint
//       - 112 4-bit entries for block shapes (7 shapes * 4 pixels * 4 rotations = 112)
//       - Each pixel is 2D vector (0bXXYY) stored in 4-bit entry
//   - Tiny program ROM footprint
//       - Fits in 256 instructions (8-bit Program Counter)
//   - Tiny Program Counter stack (no recursion)
//       - 23 functions: 16 single-call (GOTO), 5 multi-call (CALL/RET), 2 entry points
//       - Max CALL/RET stack depth: 2 (fits a 1-bit PC stack pointer)
//             bDraw -> bPixelPrepare
//             bIsColliding -> bPixelPrepare
//   - Keypad input
//       - Bit 0 = DOWN
//       - Bits 1..3 = LEFT, RIGHT, ROTATE (MSB wins)
//       - Up to two keys processed in one frame: DOWN + one of LEFT, RIGHT, ROTATE (tuned for 1..16 fps)
//       - New game via manual CPU reset
//   - Timing
//       - Frames driven by external $tick counter (increments once per frame; catches up missed ticks)
//       - Constant auto-down interval (500 ms), reused as the floor lock timer once grounded
//   - Configurable word size, display dimensions, and target FPS (1..16 fps)
//
// Gameplay
//   - All 7 classic shapes, constant fall speed, diagonal movement on DOWN + LEFT/RIGHT/ROTATE
//   - Move-reset lock delay once grounded (uncapped) without stalling mid-air gravity
//   - Simple loop-cycle piece randomizer
//
// Skipped to fit in 256 program ROM words
//   - No software NEW_GAME button (use CPU reset)
//   - No wall kicks, lock move limit, dedicated lock timer, or speed-up per cleared row
//   - No key repeat timers
//   - No score, level, or line counters
//   - No next-piece preview, hold slot, hard drop, or ghost piece
//   - No 7-bag randomizer, sound, pause state, or line-clear animations
//
// Project started a long time ago in 2022 as an experiment with redux-style
// programming. It evolved into something that is as close as possible
// to the bare metal homemade CPU or microcontrollers.
// If you find this code useful, please star the project on GitHub -
// it really gives me a kick to build more stuff like this. Thanks! :)
//
// Tags
//   - Bare Blocks / Falling-blocks puzzle game / Brick game
//   - Homemade CPU / Microcontroller / 5-bit / 6-bit / 8-bit / Assembly
//   - LED matrix / Minimalist game engine
//
// https://github.com/robertrypula/bare-blocks
// (c) Robert Rypuła 2022 - 2026


//  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
// | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
// |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
// | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
// |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                      Bare Blocks Game v2 (256-word)
//
// Under the hood
//   - Strict 1:1 low-level port of v1-256 (each statement maps to 1 atomic CPU instruction)
//   - Runs on tiny word sizes (as low as 5-bit out of the box)
//   - 5-bit unified CPU address space (32 slots: x00..x1F) - no data stack, no locals or params
//       - x00..x0F (A4 = 0): CPU registers, combinational ports, and I/O ($keypad, $tick)
//       - x10..x1F (A4 = 1): 15 general-purpose variables + 1 spare slot
//   - Minimal ALU & branching (unsigned integers only, 9 operations via single $alu port)
//       - Arithmetic & bitwise: +, -, &, |, ~, <<, >> (no *, /, %, ^)
//       - Comparisons: ==, < (no !=, <=, >, >=)
//       - 4-bit ALU opcode muxed from IMM[3:0] on moves and DST[3:0] on JZ (REG_WE inhibited on JZ)
//       - Single conditional jump: JZ (if (!xNN) goto #NNN)
//   - Separate external RAM bank for display via $ramRow / $ram (1 word per row, 16 rows by default)
//   - Separate data ROM for block shapes via $romRow / $romCol / $rom (112 4-bit entries: 0bXXYY)
//   - Tiny program ROM footprint
//       - 256 / 256 instructions (#000..#255, 8-bit Program Counter, 1 boot nop)
//   - Tiny Program Counter stack (no recursion)
//       - 23 functions: 16 single-call (GOTO), 5 multi-call (CALL/RET), 2 entry points
//       - Max CALL/RET stack depth: 2 (fits a 1-bit PC stack pointer)
//             bDraw -> bPixelPrepare
//             bIsColliding -> bPixelPrepare
//   - Keypad input
//       - Bit 0 = DOWN
//       - Bits 1..3 = LEFT, RIGHT, ROTATE (MSB wins)
//       - Up to two keys processed in one frame: DOWN + one of LEFT, RIGHT, ROTATE (tuned for 1..16 fps)
//       - New game via manual CPU reset
//   - Timing
//       - Frames driven by external $tick counter (increments once per frame; catches up missed ticks)
//       - Constant auto-down interval (500 ms), reused as the floor lock timer once grounded
//   - Configurable word size, display dimensions, and target FPS (1..16 fps)
//
// Gameplay
//   - All 7 classic shapes, constant fall speed, diagonal movement on DOWN + LEFT/RIGHT/ROTATE
//   - Move-reset lock delay once grounded (uncapped) without stalling mid-air gravity
//   - Simple loop-cycle piece randomizer
//
// Skipped to fit in 256 program ROM words
//   - No software NEW_GAME button (use CPU reset)
//   - No wall kicks, lock move limit, dedicated lock timer, or speed-up per cleared row
//   - No key repeat timers
//   - No score, level, or line counters
//   - No next-piece preview, hold slot, hard drop, or ghost piece
//   - No 7-bag randomizer, sound, pause state, or line-clear animations
//
// Project started a long time ago in 2022 as an experiment with redux-style
// programming. It evolved into something that is as close as possible
// to the bare metal homemade CPU or microcontrollers.
// If you find this code useful, please star the project on GitHub -
// it really gives me a kick to build more stuff like this. Thanks! :)
//
// Tags
//   - Bare Blocks / Falling-blocks puzzle game / Brick game
//   - Homemade CPU / Microcontroller / 5-bit / 6-bit / 8-bit / Assembly
//   - LED matrix / Minimalist game engine
//
// https://github.com/robertrypula/bare-blocks
// (c) Robert Rypuła 2022 - 2026







    // wordSize | max uint | max sizeX | targetFps range
    // ---------+----------+-----------+-----------------
    // 10 bit+  |    1023+ |    10+    |  1 .. 16 fps
    //  9 bit   |     511  |     9     |  1 .. 16 fps
    //  8 bit   |     255  |     8     |  1 .. 16 fps
    //  7 bit   |     127  |     7     |  1 .. 16 fps
    //  6 bit   |      63  |     6     |  1 .. 16 fps
    //  5 bit   |      31  |     5     |  1 .. 16 fps








+-----------------------------+-------------------+----------------------------------------+
|   MICROCODE ROM (3 bits)    | DATA BUS (1 bit)  |                                        |
| if_en |   mode   |   dir    | cond_bus (bus!=0) | Action                                 |
+-------+----------+----------+-------------------+----------------------------------------+
|   0   |    X     |    X     |         X         | PC = PC + 1 (normal instruction)       |
+-------+----------+----------+-------------------+----------------------------------------+
|   1   | 0 (goto) | 0 (jnz)  |         0         | PC = PC + 1 (condition false)          |
|   1   | 0 (goto) | 1 (jz)   |         1         | PC = PC + 1 (condition false)          |
|   1   | 1 (c/r)  | 0 (call) |         0         | PC = PC + 1 (condition false)          |
|   1   | 1 (c/r)  | 1 (ret)  |         0         | PC = PC + 1 (condition false)          |
+-------+----------+----------+-------------------+----------------------------------------+
|   1   | 0 (goto) | 0 (jnz)  |         1         | goto target (PC = target)              |
|   1   | 0 (goto) | 1 (jz)   |         0         | goto target (PC = target)              |
|   1   | 1 (c/r)  | 0 (call) |         1         | call target (push PC + 1, PC = target) |
|   1   | 1 (c/r)  | 1 (ret)  |         1         | ret         (PC = pop())               |
+-------+----------+----------+-------------------+----------------------------------------+
