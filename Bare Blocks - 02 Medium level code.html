<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Bare Blocks Game for microcontrollers or homemade CPUs</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <script>
        'use strict';

        //  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
        // | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
        // |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
        // | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
        // |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
        //
        //                              Bare Blocks Game
        //
        // Under the hood
        //   - Core written using simple syntax so it's easy to port to C, microcontrollers, or homemade CPU
        //   - Runs on tiny word sizes (as low as 6-bit out of the box, 5-bit with minor tweaks)
        //   - Only global variables - no function parameters or return values, no local variables
        //       - No data stack makes porting to homemade CPU easier
        //   - Minimal ALU & branching (unsigned integers only, 10 operations)
        //       - Arithmetic & bitwise: +, -, &, |, ~, <<, >> (no *, /, %, ^)
        //       - Comparisons: ==, <, <= (no !=, >, >=)
        //       - Conditions optimized for a single JZ (jump-if-zero) instruction
        //   - Tiny RAM footprint
        //       - 23 variables
        //       - 1 word per display row (16 row variables by default)
        //       - $keypad and $timeMs I/O registers
        //   - Tiny ROM footprint
        //       - 112 4-bit entries for block shapes (7 shapes * 4 pixels * 4 rotations = 112)
        //       - Each pixel is 2D vector (0bXXYY) stored in 4-bit entry
        //   - Tiny Program Counter stack (no recursion)
        //       - 30 functions: 20 single-call (GOTO), 8 multi-call (CALL/RET), 2 entry points
        //       - Max CALL/RET stack depth: 3 (fits a 2-bit PC stack pointer)
        //             actionNewGame -> bDraw -> bGetXY
        //             updateFlagGrounded -> bIsColliding -> bGetXY
        //   - Keypad input
        //       - Bit 0 = DOWN (key timer #1)
        //       - Bits 1..4 = LEFT, RIGHT, ROTATE, NEW_GAME (key timer #2)
        //       - Built-in key repeat delay & rate
        //       - Up to two keys processed in one frame: DOWN + one of the other keys like LEFT, RIGHT, ROTATE
        //   - Timing
        //       - Frames are equally spaced based on $timeMs (1 ms counter)
        //   - Configurable word size, display dimensions, and target FPS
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
        //   - Homemade CPU / Microcontroller / 6-bit / 8-bit / Assembly
        //   - LED matrix / Minimalist game engine
        //
        // https://github.com/robertrypula/bare-blocks
        // (c) Robert Rypuła 2022 - 2026

        function createBareBlocks(config = {}) {
            config = { ...config };

            const initInt = (name, fallback, min, max) => {
                const value = config[name] === undefined ? fallback : config[name];

                if (!Number.isInteger(value) || value < min || value > max) {
                    throw new RangeError(`${name} (${value}) must be an integer between ${min} and ${max}`);
                }

                config[name] = value;
            };

            initInt('wordSize',  30, 6, 30);
            initInt('targetFps', 60, 1, 1000);
            initInt('sizeX',     Math.min(8, config.wordSize), 6, config.wordSize);
            initInt('sizeY',     16, 6, 20);

            const timeMsPerFrame = Math.round(1000 / config.targetFps);
            const msToFrames     = (ms) => Math.max(1, Math.round(ms / timeMsPerFrame));

            // wordSize | max uint | targetFps range
            // ---------+----------+-------------------
            // 10 bit+  |    1023+ |  1 .. 1000 fps
            //  9 bit   |     511  |  2 ..  666 fps
            //  8 bit   |     255  |  4 ..  285 fps
            //  7 bit   |     127  |  8 ..  133 fps
            //  6 bit   |      63  | 16 ..   64 fps
            //  5 bit   |      31  | none at 1 ms tick

            // targetFps | timeMsPerFrame | game fps   | drift
            // ----------+----------------+------------+----------------
            //  1000 fps |           1 ms | 1000.0 fps |   0.0%  (exact)
            //   750 fps |           1 ms | 1000.0 fps | +33.3%
            //   540 fps |           2 ms |  500.0 fps |  -7.4%
            //   500 fps |           2 ms |  500.0 fps |   0.0%  (exact)
            //   480 fps |           2 ms |  500.0 fps |  +4.2%
            //   360 fps |           3 ms |  333.3 fps |  -7.4%
            //   250 fps |           4 ms |  250.0 fps |   0.0%  (exact)
            //   240 fps |           4 ms |  250.0 fps |  +4.2%
            //   200 fps |           5 ms |  200.0 fps |   0.0%  (exact)
            //   180 fps |           6 ms |  166.7 fps |  -7.4%
            //   165 fps |           6 ms |  166.7 fps |  +1.0%
            //   144 fps |           7 ms |  142.9 fps |  -0.8%
            //   125 fps |           8 ms |  125.0 fps |   0.0%  (exact)
            //   120 fps |           8 ms |  125.0 fps |  +4.2%
            //   100 fps |          10 ms |  100.0 fps |   0.0%  (exact)
            //    90 fps |          11 ms |   90.9 fps |  +1.0%
            //    75 fps |          13 ms |   76.9 fps |  +2.6%
            //    60 fps |          17 ms |   58.8 fps |  -2.0%
            //    50 fps |          20 ms |   50.0 fps |   0.0%  (exact)
            //    40 fps |          25 ms |   40.0 fps |   0.0%  (exact)
            //    30 fps |          33 ms |   30.3 fps |  +1.0%
            //    25 fps |          40 ms |   25.0 fps |   0.0%  (exact)
            //    20 fps |          50 ms |   20.0 fps |   0.0%  (exact)
            //    10 fps |         100 ms |   10.0 fps |   0.0%  (exact)
            //     8 fps |         125 ms |    8.0 fps |   0.0%  (exact)
            //     5 fps |         200 ms |    5.0 fps |   0.0%  (exact)
            //     4 fps |         250 ms |    4.0 fps |   0.0%  (exact)
            //     2 fps |         500 ms |    2.0 fps |   0.0%  (exact)
            //     1 fps |        1000 ms |    1.0 fps |   0.0%  (exact)

            // =========================================================================================================
            // DEFINES - when computed you can use them as immediate values in the low level code
            // =========================================================================================================

            const DEFINE = {};

            // CPU / word
            DEFINE.WORD_SIZE               = config.wordSize;
            DEFINE.WORD_MAX_VALUE          = (1 << DEFINE.WORD_SIZE) - 1;

            // display
            DEFINE.SIZE_X                  = config.sizeX;
            DEFINE.SIZE_Y                  = config.sizeY;
            DEFINE.SIZE_X_M1               = DEFINE.SIZE_X - 1;
            DEFINE.ROW_FULL                = (1 << DEFINE.SIZE_X) - 1;
            DEFINE.ROW_EMPTY               = 0;

            // block
            DEFINE.B_SHAPES_STRIDE         = 4;  // 4 ROM rows (pixels) per shape
            DEFINE.B_SHAPES_SCALED         = 7 * DEFINE.B_SHAPES_STRIDE;
            DEFINE.B_SHAPE_I               = 0 * DEFINE.B_SHAPES_STRIDE;
            DEFINE.B_RANDOM_SHAPE_INIT     = DEFINE.B_SHAPE_I;
            DEFINE.B_ROTATION_NORTH        = 0;
            DEFINE.B_ROTATION_SOUTH        = 2;
            DEFINE.B_NEW_X                 = Math.floor((DEFINE.SIZE_X - 4) / 2);
            DEFINE.B_NEW_Y                 = 0;
            DEFINE.B_NEW_R                 = DEFINE.B_ROTATION_NORTH;

            // keypad (bit 0 = DOWN channel; bits 1..4 = decoded key 1..4)
            DEFINE.KEY_DOWN_MASK           = 0b00001;
            DEFINE.KEY_LEFT                = 1;
            DEFINE.KEY_RIGHT               = 2;
            DEFINE.KEY_ROTATE              = 3;
            DEFINE.KEY_NEW_GAME            = 4;
            DEFINE.KEY_BITS                = 4;

            // timing                                          fps examples: 100 60 50 40 25 20  10   8   5   4   2    1
            DEFINE.TIME_MS_PER_FRAME       = timeMsPerFrame;      // ms:      10 17 20 25 40 50 100 125 200 250 500 1000
            DEFINE.REPEAT_DEFAULT          = msToFrames(500);     // frames:  50 29 25 20 13 10   5   4   3   2   1    1
            DEFINE.REPEAT_DELAY_DOWN       = msToFrames(80);      // frames:   8  5  4  3  2  2   1   1   1   1   1    1
            DEFINE.REPEAT_DELAY_ARROWS     = msToFrames(160);     // frames:  16  9  8  6  4  3   2   1   1   1   1    1
            DEFINE.REPEAT_RATE_DOWN        = msToFrames(32);      // frames:   3  2  2  1  1  1   1   1   1   1   1    1
            DEFINE.REPEAT_RATE_ARROWS      = msToFrames(48);      // frames:   5  3  2  2  1  1   1   1   1   1   1    1
            DEFINE.AUTO_DOWN_DELAY_MAX     = msToFrames(1000);    // frames: 100 59 50 40 25 20  10   8   5   4   2    1
            DEFINE.AUTO_DOWN_DELAY_MIN     = msToFrames(80);      // frames:   8  5  4  3  2  2   1   1   1   1   1    1
            DEFINE.AUTO_DOWN_DELAY_STEP    = msToFrames(16);      // frames:   2  1  1  1  1  1   1   1   1   1   1    1
            DEFINE.LOCK_DELAY              = msToFrames(500);     // frames:  50 29 25 20 13 10   5   4   3   2   1    1
            DEFINE.LOCK_MOVES_MAX          = 15;
            DEFINE.AUTO_DOWN_DELAY_CLAMP   = DEFINE.AUTO_DOWN_DELAY_MIN + DEFINE.AUTO_DOWN_DELAY_STEP;

            for (const [name, value] of Object.entries(DEFINE)) {
                if (!Number.isInteger(value) || value < 0 || value > DEFINE.WORD_MAX_VALUE) {
                    throw new RangeError(`DEFINE.${name} (${value}) is outside 0..${DEFINE.WORD_MAX_VALUE}`);
                }
            }

            Object.freeze(DEFINE);

            // console.log(DEFINE);  // print computed defines

            // =========================================================================================================
            // VARIABLES - stored in RAM / homemade CPU address space (all unsigned WORD_SIZE-bit integers)
            // =========================================================================================================

            const _ = [];        // unified CPU address space (64 slots: 0x00..0x3F)
            const ADDRESS = {};  // CPU address map (name -> index in _)

            const randomWord = () => Math.floor(Math.random() * (DEFINE.WORD_MAX_VALUE + 1));

            const alloc = (name, init = randomWord()) => {
                const addr = _.length;
                ADDRESS[name] = addr;
                _.push(init);
                Object.defineProperty(_, name, typeof init === 'function'
                    ? { get: init }
                    : { get: () => _[addr], set: (value) => { _[addr] = value; } }
                );
            };

            // CPU registers & combinational ports
            alloc('$data');                                                         // 0x00: immediate operand
            alloc('$aluA');                                                         // 0x01: ALU operand A
            alloc('$aluB');                                                         // 0x02: ALU operand B
            alloc('$aluAdd', () => (_.$aluA + _.$aluB)   & DEFINE.WORD_MAX_VALUE);  // 0x03
            alloc('$aluSub', () => (_.$aluA - _.$aluB)   & DEFINE.WORD_MAX_VALUE);  // 0x04
            alloc('$aluAnd', () => (_.$aluA & _.$aluB)   & DEFINE.WORD_MAX_VALUE);  // 0x05
            alloc('$aluOr',  () => (_.$aluA | _.$aluB)   & DEFINE.WORD_MAX_VALUE);  // 0x06
            alloc('$aluNot', () => (~_.$aluA)            & DEFINE.WORD_MAX_VALUE);  // 0x07
            alloc('$aluShl', () => (_.$aluA << _.$aluB)  & DEFINE.WORD_MAX_VALUE);  // 0x08
            alloc('$aluShr', () => (_.$aluA >>> _.$aluB) & DEFINE.WORD_MAX_VALUE);  // 0x09
            alloc('$aluEq',  () => (_.$aluA === _.$aluB ? 1 : 0));                  // 0x0A
            alloc('$aluLt',  () => (_.$aluA < _.$aluB   ? 1 : 0));                  // 0x0B
            alloc('$aluLte', () => (_.$aluA <= _.$aluB  ? 1 : 0));                  // 0x0C
            alloc('$dest');                                                         // 0x0D: indirect write pointer
            alloc('$src');                                                          // 0x0E: indirect read pointer
            alloc('$romRow');                                                       // 0x0F: ROM row (0..27)
            alloc('$romCol');                                                       // 0x10: ROM col (0..3)
            alloc('$rom',    () => ROM_B[_.$romRow][_.$romCol]);                    // 0x11: ROM data read port

            // I/O
            alloc('$timeMs');                                                       // 0x12
            alloc('$keypad', 0);                                                    // 0x13
            alloc('$displayCommit');                                                // 0x14: reserved (optional display latch)
            alloc('$display00');                                                    // 0x15
            alloc('$display01');                                                    // 0x16
            alloc('$display02');                                                    // 0x17
            alloc('$display03');                                                    // 0x18
            alloc('$display04');                                                    // 0x19
            alloc('$display05');                                                    // 0x1A
            alloc('$display06');                                                    // 0x1B
            alloc('$display07');                                                    // 0x1C
            alloc('$display08');                                                    // 0x1D
            alloc('$display09');                                                    // 0x1E
            alloc('$display10');                                                    // 0x1F
            alloc('$display11');                                                    // 0x20
            alloc('$display12');                                                    // 0x21
            alloc('$display13');                                                    // 0x22
            alloc('$display14');                                                    // 0x23
            alloc('$display15');                                                    // 0x24
            alloc('$display16');                                                    // 0x25
            alloc('$display17');                                                    // 0x26
            alloc('$display18');                                                    // 0x27
            alloc('$display19');                                                    // 0x28

            // scratch
            alloc('a');                                                             // 0x29: accumulator / param / return
            alloc('i');                                                             // 0x2A: loop counter
            alloc('x');                                                             // 0x2B: pixel X or temp
            alloc('y');                                                             // 0x2C: pixel Y or temp

            // state
            alloc('flagGameOver');                                                  // 0x2D
            alloc('flagGrounded');                                                  // 0x2E
            alloc('bX');                                                            // 0x2F
            alloc('bY');                                                            // 0x30
            alloc('bR');                                                            // 0x31
            alloc('bS');                                                            // 0x32
            alloc('bRandomShape');                                                  // 0x33
            alloc('key');                                                           // 0x34
            alloc('keyRaw');                                                        // 0x35
            alloc('keyDown');                                                       // 0x36
            alloc('keyDownRaw');                                                    // 0x37
            alloc('timerKeyRepeat');                                                // 0x38
            alloc('timerKeyDown');                                                  // 0x39
            alloc('timerAutoDown');                                                 // 0x3A
            alloc('timerLock');                                                     // 0x3B
            alloc('autoDownDelay');                                                 // 0x3C
            alloc('lockMovesRemaining');                                            // 0x3D
            alloc('timeMsSnapshot');                                                // 0x3E
            alloc('timeMsAcc');                                                     // 0x3F


            Object.freeze(ADDRESS);

            // console.log(ADDRESS);  // print CPU address map

            // =========================================================================================================
            // CONSTANTS - stored in data ROM
            // =========================================================================================================

            const ROM_B = [
                // 0: 'I' shape                          0123             0123             0123             0123
                [0b0001, 0b1000, 0b0010, 0b0100],  //  0 .... (0,1)  |  0 ..#. (2,0)  |  0 .... (0,2)  |  0 .#.. (1,0)
                [0b0101, 0b1001, 0b0110, 0b0101],  //  1 #### (1,1)  |  1 ..#. (2,1)  |  1 .... (1,2)  |  1 .#.. (1,1)
                [0b1001, 0b1010, 0b1010, 0b0110],  //  2 .... (2,1)  |  2 ..#. (2,2)  |  2 #### (2,2)  |  2 .#.. (1,2)
                [0b1101, 0b1011, 0b1110, 0b0111],  //  3 .... (3,1)  |  3 ..#. (2,3)  |  3 .... (3,2)  |  3 .#.. (1,3)

                // 1: 'L' shape                          0123             0123             0123             0123
                [0b1000, 0b0100, 0b0001, 0b0000],  //  0 ..#. (2,0)  |  0 .#.. (1,0)  |  0 .... (0,1)  |  0 ##.. (0,0)
                [0b0001, 0b0101, 0b0101, 0b0100],  //  1 ###. (0,1)  |  1 .#.. (1,1)  |  1 ###. (1,1)  |  1 .#.. (1,0)
                [0b0101, 0b0110, 0b1001, 0b0101],  //  2 .... (1,1)  |  2 .##. (1,2)  |  2 #... (2,1)  |  2 .#.. (1,1)
                [0b1001, 0b1010, 0b0010, 0b0110],  //  3 .... (2,1)  |  3 .... (2,2)  |  3 .... (0,2)  |  3 .... (1,2)

                // 2: 'O' shape                          0123             0123             0123             0123
                [0b0100, 0b0100, 0b0100, 0b0100],  //  0 .##. (1,0)  |  0 .##. (1,0)  |  0 .##. (1,0)  |  0 .##. (1,0)
                [0b1000, 0b1000, 0b1000, 0b1000],  //  1 .##. (2,0)  |  1 .##. (2,0)  |  1 .##. (2,0)  |  1 .##. (2,0)
                [0b0101, 0b0101, 0b0101, 0b0101],  //  2 .... (1,1)  |  2 .... (1,1)  |  2 .... (1,1)  |  2 .... (1,1)
                [0b1001, 0b1001, 0b1001, 0b1001],  //  3 .... (2,1)  |  3 .... (2,1)  |  3 .... (2,1)  |  3 .... (2,1)

                // 3: 'S' shape                          0123             0123             0123             0123
                [0b0100, 0b0100, 0b0101, 0b0000],  //  0 .##. (1,0)  |  0 .#.. (1,0)  |  0 .... (1,1)  |  0 #... (0,0)
                [0b1000, 0b0101, 0b1001, 0b0001],  //  1 ##.. (2,0)  |  1 .##. (1,1)  |  1 .##. (2,1)  |  1 ##.. (0,1)
                [0b0001, 0b1001, 0b0010, 0b0101],  //  2 .... (0,1)  |  2 ..#. (2,1)  |  2 ##.. (0,2)  |  2 .#.. (1,1)
                [0b0101, 0b1010, 0b0110, 0b0110],  //  3 .... (1,1)  |  3 .... (2,2)  |  3 .... (1,2)  |  3 .... (1,2)

                // 4: 'T' shape                          0123             0123             0123             0123
                [0b0100, 0b0100, 0b0001, 0b0100],  //  0 .#.. (1,0)  |  0 .#.. (1,0)  |  0 .... (0,1)  |  0 .#.. (1,0)
                [0b0001, 0b0101, 0b0101, 0b0001],  //  1 ###. (0,1)  |  1 .##. (1,1)  |  1 ###. (1,1)  |  1 ##.. (0,1)
                [0b0101, 0b1001, 0b1001, 0b0101],  //  2 .... (1,1)  |  2 .#.. (2,1)  |  2 .#.. (2,1)  |  2 .#.. (1,1)
                [0b1001, 0b0110, 0b0110, 0b0110],  //  3 .... (2,1)  |  3 .... (1,2)  |  3 .... (1,2)  |  3 .... (1,2)

                // 5: 'J' shape                          0123             0123             0123             0123
                [0b0000, 0b0100, 0b0001, 0b0100],  //  0 #... (0,0)  |  0 .##. (1,0)  |  0 .... (0,1)  |  0 .#.. (1,0)
                [0b0001, 0b1000, 0b0101, 0b0101],  //  1 ###. (0,1)  |  1 .#.. (2,0)  |  1 ###. (1,1)  |  1 .#.. (1,1)
                [0b0101, 0b0101, 0b1001, 0b0010],  //  2 .... (1,1)  |  2 .#.. (1,1)  |  2 ..#. (2,1)  |  2 ##.. (0,2)
                [0b1001, 0b0110, 0b1010, 0b0110],  //  3 .... (2,1)  |  3 .... (1,2)  |  3 .... (2,2)  |  3 .... (1,2)

                // 6: 'Z' shape                          0123             0123             0123             0123
                [0b0000, 0b1000, 0b0001, 0b0100],  //  0 ##.. (0,0)  |  0 ..#. (2,0)  |  0 .... (0,1)  |  0 .#.. (1,0)
                [0b0100, 0b0101, 0b0101, 0b0001],  //  1 .##. (1,0)  |  1 .##. (1,1)  |  1 ##.. (1,1)  |  1 ##.. (0,1)
                [0b0101, 0b1001, 0b0110, 0b0101],  //  2 .... (1,1)  |  2 .#.. (2,1)  |  2 .##. (1,2)  |  2 #... (1,1)
                [0b1001, 0b0110, 0b1010, 0b0010],  //  3 .... (2,1)  |  3 .... (1,2)  |  3 .... (2,2)  |  3 .... (0,2)
            ];

            // =========================================================================================================
            // CODE - stored in program ROM / homemade CPU microcode
            // =========================================================================================================

                                                                                     // #000 |       nop
                                                                                     // #001 |       nop
                                                                                     // #002 |       nop
                                                                                     // #003 |       nop
                                                                                     // #004 |       nop
                                                                                     // #005 |       nop
                                                                                     // #006 |       nop
                                                                                     // #007 |       goto main

            // type: GOTO | called: 1x
            function pixelSet() {
                _.$aluA = _.$data = DEFINE.SIZE_X_M1;                                // #008 | pxSt: x01 = x00 = 0x07
                _.$aluB = _.x;                                                       // #009 |       x02 = x2B
                _.a = _.$aluSub;                                                     // #010 |       x29 = x04
                _.$aluA = _.$data = 1;                                               // #011 |       x01 = x00 = 0x01
                _.$aluB = _.a;                                                       // #012 |       x02 = x29
                _.a = _.$aluShl;                                                     // #013 |       x29 = x08
                _.$aluA = _.$data = ADDRESS.$display00;                              // #014 |       x01 = x00 = 0x15
                _.$aluB = _.y;                                                       // #015 |       x02 = x2C
                _.y = _.$aluAdd;                                                     // #016 |       x2C = x03
                _.$src = _.y;                                                        // #017 |       x0E = x2C
                _.$dest = _.y;                                                       // #018 |       x0D = x2C
                _.$aluA = _.a;                                                       // #019 |       x01 = x29
                _.$aluB = _[_.$src];                                                 // #020 |       x02 = [x0E]
                _.a = _.$aluOr;                                                      // #021 |       x29 = x06
                _[_.$dest] = _.a;                                                    // #022 |       [x0D] = x29
            }                                                                        // #023 |       goto #147

            // type: GOTO | called: 1x
            function pixelClear() {
                _.$aluA = _.$data = DEFINE.SIZE_X_M1;                                // #024 | pxCl: x01 = x00 = 0x07
                _.$aluB = _.x;                                                       // #025 |       x02 = x2B
                _.a = _.$aluSub;                                                     // #026 |       x29 = x04
                _.$aluA = _.$data = 1;                                               // #027 |       x01 = x00 = 0x01
                _.$aluB = _.a;                                                       // #028 |       x02 = x29
                _.a = _.$aluShl;                                                     // #029 |       x29 = x08
                _.$aluA = _.a;                                                       // #030 |       x01 = x29
                _.a = _.$aluNot;                                                     // #031 |       x29 = x07
                _.$aluA = _.$data = ADDRESS.$display00;                              // #032 |       x01 = x00 = 0x15
                _.$aluB = _.y;                                                       // #033 |       x02 = x2C
                _.y = _.$aluAdd;                                                     // #034 |       x2C = x03
                _.$src = _.y;                                                        // #035 |       x0E = x2C
                _.$dest = _.y;                                                       // #036 |       x0D = x2C
                _.$aluA = _.a;                                                       // #037 |       x01 = x29
                _.$aluB = _[_.$src];                                                 // #038 |       x02 = [x0E]
                _.a = _.$aluAnd;                                                     // #039 |       x29 = x05
                _[_.$dest] = _.a;                                                    // #040 |       [x0D] = x29
            }                                                                        // #041 |       goto #156

            // type: GOTO | called: 1x
            function pixelRead() {
                _.$aluA = _.$data = DEFINE.SIZE_X;                                   // #042 | pxRd: x01 = x00 = 0x08
                _.$aluB = _.x;                                                       // #043 |       x02 = x2B
                if (_.$aluLte) {                                                     // #044 |       if (!x0C) goto #047
                    _.a = _.$data = 1;                                               // #045 |       x29 = x00 = 0x01
                    return;                                                          // #046 |       goto #064
                }                                                                    //      |
                _.$aluA = _.$data = DEFINE.SIZE_Y;                                   // #047 | :     x01 = x00 = 0x10
                _.$aluB = _.y;                                                       // #048 |       x02 = x2C
                if (_.$aluLte) {                                                     // #049 |       if (!x0C) goto #052
                    _.a = _.$data = 1;                                               // #050 |       x29 = x00 = 0x01
                    return;                                                          // #051 |       goto #064
                }                                                                    //      |
                _.$aluA = _.$data = DEFINE.SIZE_X_M1;                                // #052 | :     x01 = x00 = 0x07
                _.$aluB = _.x;                                                       // #053 |       x02 = x2B
                _.a = _.$aluSub;                                                     // #054 |       x29 = x04
                _.$aluA = _.$data = 1;                                               // #055 |       x01 = x00 = 0x01
                _.$aluB = _.a;                                                       // #056 |       x02 = x29
                _.a = _.$aluShl;                                                     // #057 |       x29 = x08
                _.$aluA = _.$data = ADDRESS.$display00;                              // #058 |       x01 = x00 = 0x15
                _.$aluB = _.y;                                                       // #059 |       x02 = x2C
                _.$src = _.$aluAdd;                                                  // #060 |       x0E = x03
                _.$aluA = _.a;                                                       // #061 |       x01 = x29
                _.$aluB = _[_.$src];                                                 // #062 |       x02 = [x0E]
                _.a = _.$aluAnd;                                                     // #063 |       x29 = x05
            }                                                                        // #064 | :     goto #165

            // type: GOTO | called: 1x
            function updateAutoDownDelay() {
                _.$aluA = _.$data = DEFINE.AUTO_DOWN_DELAY_CLAMP;                    // #065 | uADl: x01 = x00 = 0x06
                _.$aluB = _.autoDownDelay;                                           // #066 |       x02 = x3C
                if (_.$aluLt) {                                                      // #067 |       if (!x0B) goto #072
                    _.$aluA = _.autoDownDelay;                                       // #068 |       x01 = x3C
                    _.$aluB = _.$data = DEFINE.AUTO_DOWN_DELAY_STEP;                 // #069 |       x02 = x00 = 0x01
                    _.autoDownDelay = _.$aluSub;                                     // #070 |       x3C = x04
                } else {                                                             // #071 |       goto #073
                    _.autoDownDelay = _.$data = DEFINE.AUTO_DOWN_DELAY_MIN;          // #072 | :     x3C = x00 = 0x05
                }                                                                    //      |
            }                                                                        // #073 | :     goto #088

            // type: GOTO | called: 1x
            function displayFullRowsClear() {
                _.i = _.$data = DEFINE.SIZE_Y;                                       // #074 | dRCl: x2A = x00 = 0x10
                _.y = _.$data = DEFINE.SIZE_Y;                                       // #075 |       x2C = x00 = 0x10
                while (_.i) {                                                        // #076 | :     if (!x2A) goto #101
                    _.$aluA = _.i;                                                   // #077 |       x01 = x2A
                    _.$aluB = _.$data = 1;                                           // #078 |       x02 = x00 = 0x01
                    _.i = _.$aluSub;                                                 // #079 |       x2A = x04
                    _.$aluA = _.$data = ADDRESS.$display00;                          // #080 |       x01 = x00 = 0x15
                    _.$aluB = _.i;                                                   // #081 |       x02 = x2A
                    _.$src = _.$aluAdd;                                              // #082 |       x0E = x03
                    _.a = _[_.$src];                                                 // #083 |       x29 = [x0E]
                    _.$aluA = _.a;                                                   // #084 |       x01 = x29
                    _.$aluB = _.$data = DEFINE.ROW_FULL;                             // #085 |       x02 = x00 = 0xFF
                    if (_.$aluEq) {                                                  // #086 |       if (!x0A) goto #089
                        updateAutoDownDelay();                                       // #087 |       goto uADl
                    } else {                                                         // #088 | :     goto #100
                        _.$aluA = _.y;                                               // #089 | :     x01 = x2C
                        _.$aluB = _.$data = 1;                                       // #090 |       x02 = x00 = 0x01
                        _.y = _.$aluSub;                                             // #091 |       x2C = x04
                        _.$aluA = _.i;                                               // #092 |       x01 = x2A
                        _.$aluB = _.y;                                               // #093 |       x02 = x2C
                        if (_.$aluEq) {                                              // #094 |       if (!x0A) goto #096
                        } else {                                                     // #095 |       goto #100
                            _.$aluA = _.$data = ADDRESS.$display00;                  // #096 | :     x01 = x00 = 0x15
                            _.$aluB = _.y;                                           // #097 |       x02 = x2C
                            _.$dest = _.$aluAdd;                                     // #098 |       x0D = x03
                            _[_.$dest] = _.a;                                        // #099 |       [x0D] = x29
                        }                                                            //      |
                    }                                                                //      |
                }                                                                    // #100 | :     goto #076
                while (_.y) {                                                        // #101 | :     if (!x2C) goto #110
                    _.$aluA = _.y;                                                   // #102 |       x01 = x2C
                    _.$aluB = _.$data = 1;                                           // #103 |       x02 = x00 = 0x01
                    _.y = _.$aluSub;                                                 // #104 |       x2C = x04
                    _.$aluA = _.$data = ADDRESS.$display00;                          // #105 |       x01 = x00 = 0x15
                    _.$aluB = _.y;                                                   // #106 |       x02 = x2C
                    _.$dest = _.$aluAdd;                                             // #107 |       x0D = x03
                    _[_.$dest] = _.$data = DEFINE.ROW_EMPTY;                         // #108 |       [x0D] = x00 = 0x00
                }                                                                    // #109 |       goto #101
            }                                                                        // #110 | :     goto #441

            // type: GOTO | called: 1x
            function displayFill() {
                _.y = _.$data = DEFINE.SIZE_Y;                                       // #111 | dFil: x2C = x00 = 0x10
                while (_.y) {                                                        // #112 | :     if (!x2C) goto #121
                    _.$aluA = _.y;                                                   // #113 |       x01 = x2C
                    _.$aluB = _.$data = 1;                                           // #114 |       x02 = x00 = 0x01
                    _.y = _.$aluSub;                                                 // #115 |       x2C = x04
                    _.$aluA = _.$data = ADDRESS.$display00;                          // #116 |       x01 = x00 = 0x15
                    _.$aluB = _.y;                                                   // #117 |       x02 = x2C
                    _.$dest = _.$aluAdd;                                             // #118 |       x0D = x03
                    _[_.$dest] = _.a;                                                // #119 |       [x0D] = x29
                }                                                                    // #120 |       goto #112
            }                                                                        // #121 | :     goto #252

            // type: CALL/RET | called: 3x
            function bGetXY() {
                _.$aluA = _.bS;                                                      // #122 | bGXY: x01 = x32
                _.$aluB = _.i;                                                       // #123 |       x02 = x2A
                _.$romRow = _.$aluAdd;                                               // #124 |       x0F = x03
                _.$romCol = _.bR;                                                    // #125 |       x10 = x31
                _.a = _.$rom;                                                        // #126 |       x29 = x11
                _.$aluA = _.a;                                                       // #127 |       x01 = x29
                _.$aluB = _.$data = 2;                                               // #128 |       x02 = x00 = 0x02
                _.x = _.$aluShr;                                                     // #129 |       x2B = x09
                _.$aluA = _.a;                                                       // #130 |       x01 = x29
                _.$aluB = _.$data = 0x3;                                             // #131 |       x02 = x00 = 0x03
                _.y = _.$aluAnd;                                                     // #132 |       x2C = x05
                _.$aluA = _.bX;                                                      // #133 |       x01 = x2F
                _.$aluB = _.x;                                                       // #134 |       x02 = x2B
                _.x = _.$aluAdd;                                                     // #135 |       x2B = x03
                _.$aluA = _.bY;                                                      // #136 |       x01 = x30
                _.$aluB = _.y;                                                       // #137 |       x02 = x2C
                _.y = _.$aluAdd;                                                     // #138 |       x2C = x03
            }                                                                        // #139 |       ret

            // type: CALL/RET | called: 3x
            function bDraw() {
                _.i = _.$data = 4;                                                   // #140 | bDrw: x2A = x00 = 0x04
                while (_.i) {                                                        // #141 | :     if (!x2A) goto #148
                    _.$aluA = _.i;                                                   // #142 |       x01 = x2A
                    _.$aluB = _.$data = 1;                                           // #143 |       x02 = x00 = 0x01
                    _.i = _.$aluSub;                                                 // #144 |       x2A = x04
                    bGetXY();                                                        // #145 |       call bGXY
                    pixelSet();                                                      // #146 |       goto pxSt
                }                                                                    // #147 | :     goto #141
            }                                                                        // #148 | :     ret

            // type: GOTO | called: 1x
            function bErase() {
                _.i = _.$data = 4;                                                   // #149 | bErs: x2A = x00 = 0x04
                while (_.i) {                                                        // #150 | :     if (!x2A) goto #157
                    _.$aluA = _.i;                                                   // #151 |       x01 = x2A
                    _.$aluB = _.$data = 1;                                           // #152 |       x02 = x00 = 0x01
                    _.i = _.$aluSub;                                                 // #153 |       x2A = x04
                    bGetXY();                                                        // #154 |       call bGXY
                    pixelClear();                                                    // #155 |       goto pxCl
                }                                                                    // #156 | :     goto #150
            }                                                                        // #157 | :     goto #411

            // type: CALL/RET | called: 10x
            function bIsColliding() {
                _.i = _.$data = 4;                                                   // #158 | bCol: x2A = x00 = 0x04
                while (_.i) {                                                        // #159 | :     if (!x2A) goto #168
                    _.$aluA = _.i;                                                   // #160 |       x01 = x2A
                    _.$aluB = _.$data = 1;                                           // #161 |       x02 = x00 = 0x01
                    _.i = _.$aluSub;                                                 // #162 |       x2A = x04
                    bGetXY();                                                        // #163 |       call bGXY
                    pixelRead();                                                     // #164 |       goto pxRd
                    if (_.a) {                                                       // #165 | :     if (!x29) goto #167
                        break;                                                       // #166 |       goto #168
                    }                                                                //      |
                }                                                                    // #167 | :     goto #159
            }

            // type: GOTO | called: 1x
            function bWallKick() {
                _.$aluA = _.bX;                                                      // #169 | bWKk: x01 = x2F
                _.$aluB = _.$data = 1;                                               // #170 |       x02 = x00 = 0x01
                _.bX = _.$aluSub;                                                    // #171 |       x2F = x04
                bIsColliding();                                                      // #172 |       call bCol
                if (_.a) {                                                           // #173 |       if (!x29) goto #178
                    _.$aluA = _.bX;                                                  // #174 |       x01 = x2F
                    _.$aluB = _.$data = 1;                                           // #175 |       x02 = x00 = 0x01
                    _.bX = _.$aluAdd;                                                // #176 |       x2F = x03
                } else {                                                             // #177 |       goto #179
                    return;                                                          // #178 | :     goto #221
                }                                                                    //      |
                _.$aluA = _.bX;                                                      // #179 | :     x01 = x2F
                _.$aluB = _.$data = 1;                                               // #180 |       x02 = x00 = 0x01
                _.bX = _.$aluAdd;                                                    // #181 |       x2F = x03
                bIsColliding();                                                      // #182 |       call bCol
                if (_.a) {                                                           // #183 |       if (!x29) goto #188
                    _.$aluA = _.bX;                                                  // #184 |       x01 = x2F
                    _.$aluB = _.$data = 1;                                           // #185 |       x02 = x00 = 0x01
                    _.bX = _.$aluSub;                                                // #186 |       x2F = x04
                } else {                                                             // #187 |       goto #189
                    return;                                                          // #188 | :     goto #221
                }                                                                    //      |
                _.$aluA = _.bS;                                                      // #189 | :     x01 = x32
                _.$aluB = _.$data = DEFINE.B_SHAPE_I;                                // #190 |       x02 = x00 = 0x00
                if (_.$aluEq) {                                                      // #191 |       if (!x0A) goto #193
                } else {                                                             // #192 |       goto #194
                    return;                                                          // #193 | :     goto #221
                }                                                                    //      |
                _.$aluA = _.bR;                                                      // #194 | :     x01 = x31
                _.$aluB = _.$data = DEFINE.B_ROTATION_NORTH;                         // #195 |       x02 = x00 = 0x00
                if (_.$aluEq) {                                                      // #196 |       if (!x0A) goto #208
                    _.$aluA = _.bX;                                                  // #197 |       x01 = x2F
                    _.$aluB = _.$data = 2;                                           // #198 |       x02 = x00 = 0x02
                    _.bX = _.$aluSub;                                                // #199 |       x2F = x04
                    bIsColliding();                                                  // #200 |       call bCol
                    if (_.a) {                                                       // #201 |       if (!x29) goto #206
                        _.$aluA = _.bX;                                              // #202 |       x01 = x2F
                        _.$aluB = _.$data = 2;                                       // #203 |       x02 = x00 = 0x02
                        _.bX = _.$aluAdd;                                            // #204 |       x2F = x03
                    } else {                                                         // #205 |       goto #207
                        return;                                                      // #206 | :     goto #221
                    }                                                                //      |
                } else {                                                             // #207 | :     goto #221
                    _.$aluA = _.bR;                                                  // #208 | :     x01 = x31
                    _.$aluB = _.$data = DEFINE.B_ROTATION_SOUTH;                     // #209 |       x02 = x00 = 0x02
                    if (_.$aluEq) {                                                  // #210 |       if (!x0A) goto #221
                        _.$aluA = _.bX;                                              // #211 |       x01 = x2F
                        _.$aluB = _.$data = 2;                                       // #212 |       x02 = x00 = 0x02
                        _.bX = _.$aluAdd;                                            // #213 |       x2F = x03
                        bIsColliding();                                              // #214 |       call bCol
                        if (_.a) {                                                   // #215 |       if (!x29) goto #220
                            _.$aluA = _.bX;                                          // #216 |       x01 = x2F
                            _.$aluB = _.$data = 2;                                   // #217 |       x02 = x00 = 0x02
                            _.bX = _.$aluSub;                                        // #218 |       x2F = x04
                        } else {                                                     // #219 |       goto #221
                            return;                                                  // #220 | :     goto #221
                        }                                                            //      |
                    }                                                                //      |
                }                                                                    //      |
            }                                                                        // #221 | :     goto #290

            // type: CALL/RET | called: 2x
            function bNew() {
                _.bX = _.$data = DEFINE.B_NEW_X;                                     // #222 | bNew: x2F = x00 = 0x02
                _.bY = _.$data = DEFINE.B_NEW_Y;                                     // #223 |       x30 = x00 = 0x00
                _.bR = _.$data = DEFINE.B_NEW_R;                                     // #224 |       x31 = x00 = 0x00
                _.bS = _.bRandomShape;                                               // #225 |       x32 = x33
                _.timerLock = _.$data = DEFINE.LOCK_DELAY;                           // #226 |       x3B = x00 = 0x1D
                _.lockMovesRemaining = _.$data = DEFINE.LOCK_MOVES_MAX;              // #227 |       x3D = x00 = 0x0F
            }                                                                        // #228 |       ret

            // type: CALL/RET | called: 2x
            function updateFlagGrounded() {
                _.$aluA = _.bY;                                                      // #229 | uFGd: x01 = x30
                _.$aluB = _.$data = 1;                                               // #230 |       x02 = x00 = 0x01
                _.bY = _.$aluAdd;                                                    // #231 |       x30 = x03
                bIsColliding();                                                      // #232 |       call bCol
                _.$aluA = _.bY;                                                      // #233 |       x01 = x30
                _.$aluB = _.$data = 1;                                               // #234 |       x02 = x00 = 0x01
                _.bY = _.$aluSub;                                                    // #235 |       x30 = x04
                if (_.a) {                                                           // #236 |       if (!x29) goto #239
                    _.flagGrounded = _.$data = 1;                                    // #237 |       x2E = x00 = 0x01
                } else {                                                             // #238 |       goto #240
                    _.flagGrounded = _.$data = 0;                                    // #239 | :     x2E = x00 = 0x00
                }                                                                    //      |
            }                                                                        // #240 | :     ret

            // type: CALL/RET | called: 3x
            function updateTimerLock() {
                _.$aluA = _.timerLock;                                               // #241 | uTLk: x01 = x3B
                _.$aluB = _.$data = DEFINE.LOCK_DELAY;                               // #242 |       x02 = x00 = 0x1D
                if (_.$aluLt) {                                                      // #243 |       if (!x0B) goto #249
                    if (_.lockMovesRemaining) {                                      // #244 |       if (!x3D) goto #249
                        _.timerLock = _.$data = DEFINE.LOCK_DELAY;                   // #245 |       x3B = x00 = 0x1D
                        _.$aluA = _.lockMovesRemaining;                              // #246 |       x01 = x3D
                        _.$aluB = _.$data = 1;                                       // #247 |       x02 = x00 = 0x01
                        _.lockMovesRemaining = _.$aluSub;                            // #248 |       x3D = x04
                    }                                                                //      |
                }                                                                    //      |
            }                                                                        // #249 | :     ret

            // type: CALL/RET | called: 2x
            function actionNewGame() {
                _.a = _.$data = DEFINE.ROW_EMPTY;                                    // #250 | aNew: x29 = x00 = 0x00
                displayFill();                                                       // #251 |       goto dFil
                bNew();                                                              // #252 | :     call bNew
                bDraw();                                                             // #253 |       call bDrw
                _.autoDownDelay = _.$data = DEFINE.AUTO_DOWN_DELAY_MAX;              // #254 |       x3C = x00 = 0x3B
                _.timerAutoDown = _.autoDownDelay;                                   // #255 |       x3A = x3C
                _.flagGrounded = _.$data = 0;                                        // #256 |       x2E = x00 = 0x00
                _.flagGameOver = _.$data = 0;                                        // #257 |       x2D = x00 = 0x00
            }                                                                        // #258 |       ret

            // type: GOTO | called: 1x
            function actionLeft() {
                _.$aluA = _.bX;                                                      // #259 | aLft: x01 = x2F
                _.$aluB = _.$data = 1;                                               // #260 |       x02 = x00 = 0x01
                _.bX = _.$aluSub;                                                    // #261 |       x2F = x04
                bIsColliding();                                                      // #262 |       call bCol
                if (_.a) {                                                           // #263 |       if (!x29) goto #268
                    _.$aluA = _.bX;                                                  // #264 |       x01 = x2F
                    _.$aluB = _.$data = 1;                                           // #265 |       x02 = x00 = 0x01
                    _.bX = _.$aluAdd;                                                // #266 |       x2F = x03
                } else {                                                             // #267 |       goto #269
                    updateTimerLock();                                               // #268 | :     call uTLk
                }                                                                    //      |
            }                                                                        // #269 | :     goto #415

            // type: GOTO | called: 1x
            function actionRight() {
                _.$aluA = _.bX;                                                      // #270 | aRgt: x01 = x2F
                _.$aluB = _.$data = 1;                                               // #271 |       x02 = x00 = 0x01
                _.bX = _.$aluAdd;                                                    // #272 |       x2F = x03
                bIsColliding();                                                      // #273 |       call bCol
                if (_.a) {                                                           // #274 |       if (!x29) goto #279
                    _.$aluA = _.bX;                                                  // #275 |       x01 = x2F
                    _.$aluB = _.$data = 1;                                           // #276 |       x02 = x00 = 0x01
                    _.bX = _.$aluSub;                                                // #277 |       x2F = x04
                } else {                                                             // #278 |       goto #280
                    updateTimerLock();                                               // #279 | :     call uTLk
                }                                                                    //      |
            }                                                                        // #280 | :     goto #420

            // type: GOTO | called: 1x
            function actionRotate() {
                _.$aluA = _.bR;                                                      // #281 | aRot: x01 = x31
                _.$aluB = _.$data = 1;                                               // #282 |       x02 = x00 = 0x01
                _.bR = _.$aluAdd;                                                    // #283 |       x31 = x03
                _.$aluA = _.bR;                                                      // #284 |       x01 = x31
                _.$aluB = _.$data = 0x3;                                             // #285 |       x02 = x00 = 0x03
                _.bR = _.$aluAnd;                                                    // #286 |       x31 = x05
                bIsColliding();                                                      // #287 |       call bCol
                if (_.a) {                                                           // #288 |       if (!x29) goto #290
                    bWallKick();                                                     // #289 |       goto bWKk
                }                                                                    //      |
                if (_.a) {                                                           // #290 | :     if (!x29) goto #298
                    _.$aluA = _.bR;                                                  // #291 |       x01 = x31
                    _.$aluB = _.$data = 3;                                           // #292 |       x02 = x00 = 0x03
                    _.bR = _.$aluAdd;                                                // #293 |       x31 = x03
                    _.$aluA = _.bR;                                                  // #294 |       x01 = x31
                    _.$aluB = _.$data = 0x3;                                         // #295 |       x02 = x00 = 0x03
                    _.bR = _.$aluAnd;                                                // #296 |       x31 = x05
                } else {                                                             // #297 |       goto #299
                    updateTimerLock();                                               // #298 | :     call uTLk
                }                                                                    //      |
            }                                                                        // #299 | :     goto #425

            // type: GOTO | called: 1x
            function actionDown() {
                _.$aluA = _.bY;                                                      // #300 | aDwn: x01 = x30
                _.$aluB = _.$data = 1;                                               // #301 |       x02 = x00 = 0x01
                _.bY = _.$aluAdd;                                                    // #302 |       x30 = x03
                bIsColliding();                                                      // #303 |       call bCol
                if (_.a) {                                                           // #304 |       if (!x29) goto #309
                    _.$aluA = _.bY;                                                  // #305 |       x01 = x30
                    _.$aluB = _.$data = 1;                                           // #306 |       x02 = x00 = 0x01
                    _.bY = _.$aluSub;                                                // #307 |       x30 = x04
                } else {                                                             // #308 |       goto #311
                    _.timerLock = _.$data = DEFINE.LOCK_DELAY;                       // #309 | :     x3B = x00 = 0x1D
                    _.lockMovesRemaining = _.$data = DEFINE.LOCK_MOVES_MAX;          // #310 |       x3D = x00 = 0x0F
                }                                                                    //      |
            }                                                                        // #311 | :     goto #427

            // type: GOTO | called: 1x
            function updateKeyRaw() {
                _.$aluA = _.$keypad;                                                 // #312 | uKRw: x01 = x13
                _.$aluB = _.$data = 1;                                               // #313 |       x02 = x00 = 0x01
                _.a = _.$aluShr;                                                     // #314 |       x29 = x09
                _.keyRaw = _.$data = 0;                                              // #315 |       x35 = x00 = 0x00
                _.i = _.$data = 1;                                                   // #316 |       x2A = x00 = 0x01
                while (true) {                                                       //      |
                    _.$aluA = _.i;                                                   // #317 | :     x01 = x2A
                    _.$aluB = _.$data = DEFINE.KEY_BITS;                             // #318 |       x02 = x00 = 0x04
                    if (!_.$aluLte) break;                                           // #319 |       if (!x0C) goto #331
                    _.$aluA = _.a;                                                   // #320 |       x01 = x29
                    _.$aluB = _.$data = 1;                                           // #321 |       x02 = x00 = 0x01
                    if (_.$aluAnd) {                                                 // #322 |       if (!x05) goto #324
                        _.keyRaw = _.i;                                              // #323 |       x35 = x2A
                    }                                                                //      |
                    _.$aluA = _.a;                                                   // #324 | :     x01 = x29
                    _.$aluB = _.$data = 1;                                           // #325 |       x02 = x00 = 0x01
                    _.a = _.$aluShr;                                                 // #326 |       x29 = x09
                    _.$aluA = _.i;                                                   // #327 |       x01 = x2A
                    _.$aluB = _.$data = 1;                                           // #328 |       x02 = x00 = 0x01
                    _.i = _.$aluAdd;                                                 // #329 |       x2A = x03
                }                                                                    // #330 |       goto #317
            }                                                                        // #331 | :     goto #344

            // type: CALL/RET | called: 2x
            function updateTimerKeyRepeat() {
                _.timerKeyRepeat = _.$data = DEFINE.REPEAT_DEFAULT;                  // #332 | uTKr: x38 = x00 = 0x1D
                _.$aluA = _.key;                                                     // #333 |       x01 = x34
                _.$aluB = _.$data = DEFINE.KEY_LEFT;                                 // #334 |       x02 = x00 = 0x01
                if (_.$aluEq) {                                                      // #335 |       if (!x0A) goto #337
                    _.timerKeyRepeat = _.x;                                          // #336 |       x38 = x2B
                }                                                                    //      |
                _.$aluA = _.key;                                                     // #337 | :     x01 = x34
                _.$aluB = _.$data = DEFINE.KEY_RIGHT;                                // #338 |       x02 = x00 = 0x02
                if (_.$aluEq) {                                                      // #339 |       if (!x0A) goto #341
                    _.timerKeyRepeat = _.x;                                          // #340 |       x38 = x2B
                }                                                                    //      |
            }                                                                        // #341 | :     ret

            // type: GOTO | called: 1x
            function processKeypad() {
                _.x = _.keyRaw;                                                      // #342 | pKpd: x2B = x35
                updateKeyRaw();                                                      // #343 |       goto uKRw
                _.$aluA = _.x;                                                       // #344 | :     x01 = x2B
                _.$aluB = _.keyRaw;                                                  // #345 |       x02 = x35
                if (_.$aluEq) {                                                      // #346 |       if (!x0A) goto #355
                    _.key = _.$data = 0;                                             // #347 |       x34 = x00 = 0x00
                    if (_.keyRaw) {                                                  // #348 |       if (!x35) goto #354
                        if (_.timerKeyRepeat) {                                      // #349 |       if (!x38) goto #351
                        } else {                                                     // #350 |       goto #354
                            _.key = _.keyRaw;                                        // #351 | :     x34 = x35
                            _.x = _.$data = DEFINE.REPEAT_RATE_ARROWS;               // #352 |       x2B = x00 = 0x03
                            updateTimerKeyRepeat();                                  // #353 |       call uTKr
                        }                                                            //      |
                    }                                                                //      |
                } else {                                                             // #354 | :     goto #358
                    _.key = _.keyRaw;                                                // #355 | :     x34 = x35
                    _.x = _.$data = DEFINE.REPEAT_DELAY_ARROWS;                      // #356 |       x2B = x00 = 0x09
                    updateTimerKeyRepeat();                                          // #357 |       call uTKr
                }                                                                    //      |
                if (_.timerKeyRepeat) {                                              // #358 | :     if (!x38) goto #362
                    _.$aluA = _.timerKeyRepeat;                                      // #359 |       x01 = x38
                    _.$aluB = _.$data = 1;                                           // #360 |       x02 = x00 = 0x01
                    _.timerKeyRepeat = _.$aluSub;                                    // #361 |       x38 = x04
                }                                                                    //      |
            }                                                                        // #362 | :     goto #482

            // type: GOTO | called: 1x
            function processKeypadDown() {
                _.x = _.keyDownRaw;                                                  // #363 | pKDn: x2B = x37
                _.$aluA = _.$keypad;                                                 // #364 |       x01 = x13
                _.$aluB = _.$data = DEFINE.KEY_DOWN_MASK;                            // #365 |       x02 = x00 = 0x01
                _.keyDownRaw = _.$aluAnd;                                            // #366 |       x37 = x05
                _.$aluA = _.x;                                                       // #367 |       x01 = x2B
                _.$aluB = _.keyDownRaw;                                              // #368 |       x02 = x37
                if (_.$aluEq) {                                                      // #369 |       if (!x0A) goto #377
                    _.keyDown = _.$data = 0;                                         // #370 |       x36 = x00 = 0x00
                    if (_.keyDownRaw) {                                              // #371 |       if (!x37) goto #376
                        if (_.timerKeyDown) {                                        // #372 |       if (!x39) goto #374
                        } else {                                                     // #373 |       goto #376
                            _.keyDown = _.$data = 1;                                 // #374 | :     x36 = x00 = 0x01
                            _.timerKeyDown = _.$data = DEFINE.REPEAT_RATE_DOWN;      // #375 |       x39 = x00 = 0x02
                        }                                                            //      |
                    }                                                                //      |
                } else {                                                             // #376 | :     goto #379
                    _.keyDown = _.keyDownRaw;                                        // #377 | :     x36 = x37
                    _.timerKeyDown = _.$data = DEFINE.REPEAT_DELAY_DOWN;             // #378 |       x39 = x00 = 0x05
                }                                                                    //      |
                if (_.timerKeyDown) {                                                // #379 | :     if (!x39) goto #383
                    _.$aluA = _.timerKeyDown;                                        // #380 |       x01 = x39
                    _.$aluB = _.$data = 1;                                           // #381 |       x02 = x00 = 0x01
                    _.timerKeyDown = _.$aluSub;                                      // #382 |       x39 = x04
                }                                                                    //      |
            }                                                                        // #383 | :     goto #483

            // type: GOTO | called: 1x
            function processAutoDown() {
                if (_.flagGameOver) {                                                // #384 | pADn: if (!x2D) goto #386
                    return;                                                          // #385 |       goto #397
                }                                                                    //      |
                if (_.keyDown) {                                                     // #386 | :     if (!x36) goto #389
                    _.timerAutoDown = _.autoDownDelay;                               // #387 |       x3A = x3C
                } else {                                                             // #388 |       goto #393
                    if (_.timerAutoDown) {                                           // #389 | :     if (!x3A) goto #391
                    } else {                                                         // #390 |       goto #393
                        _.keyDown = _.$data = 1;                                     // #391 | :     x36 = x00 = 0x01
                        _.timerAutoDown = _.autoDownDelay;                           // #392 |       x3A = x3C
                    }                                                                //      |
                }                                                                    //      |
                if (_.timerAutoDown) {                                               // #393 | :     if (!x3A) goto #397
                    _.$aluA = _.timerAutoDown;                                       // #394 |       x01 = x3A
                    _.$aluB = _.$data = 1;                                           // #395 |       x02 = x00 = 0x01
                    _.timerAutoDown = _.$aluSub;                                     // #396 |       x3A = x04
                }                                                                    //      |
            }                                                                        // #397 | :     goto #484

            // type: GOTO | called: 1x
            function processActions() {
                if (_.key) {                                                         // #398 | pAct: if (!x34) goto #400
                } else {                                                             // #399 |       goto #403
                    if (_.keyDown) {                                                 // #400 | :     if (!x36) goto #402
                    } else {                                                         // #401 |       goto #403
                        return;                                                      // #402 | :     goto #429
                    }                                                                //      |
                }                                                                    //      |
                _.$aluA = _.key;                                                     // #403 | :     x01 = x34
                _.$aluB = _.$data = DEFINE.KEY_NEW_GAME;                             // #404 |       x02 = x00 = 0x04
                if (_.$aluEq) {                                                      // #405 |       if (!x0A) goto #408
                    actionNewGame();                                                 // #406 |       call aNew
                    return;                                                          // #407 |       goto #429
                }                                                                    //      |
                if (_.flagGameOver) {                                                // #408 | :     if (!x2D) goto #410
                    return;                                                          // #409 |       goto #429
                }                                                                    //      |
                bErase();                                                            // #410 | :     goto bErs
                _.$aluA = _.key;                                                     // #411 | :     x01 = x34
                _.$aluB = _.$data = DEFINE.KEY_LEFT;                                 // #412 |       x02 = x00 = 0x01
                if (_.$aluEq) {                                                      // #413 |       if (!x0A) goto #416
                    actionLeft();                                                    // #414 |       goto aLft
                } else {                                                             // #415 | :     goto #425
                    _.$aluA = _.key;                                                 // #416 | :     x01 = x34
                    _.$aluB = _.$data = DEFINE.KEY_RIGHT;                            // #417 |       x02 = x00 = 0x02
                    if (_.$aluEq) {                                                  // #418 |       if (!x0A) goto #421
                        actionRight();                                               // #419 |       goto aRgt
                    } else {                                                         // #420 | :     goto #425
                        _.$aluA = _.key;                                             // #421 | :     x01 = x34
                        _.$aluB = _.$data = DEFINE.KEY_ROTATE;                       // #422 |       x02 = x00 = 0x03
                        if (_.$aluEq) {                                              // #423 |       if (!x0A) goto #425
                            actionRotate();                                          // #424 |       goto aRot
                        }                                                            //      |
                    }                                                                //      |
                }                                                                    //      |
                if (_.keyDown) {                                                     // #425 | :     if (!x36) goto #427
                    actionDown();                                                    // #426 |       goto aDwn
                }                                                                    //      |
                updateFlagGrounded();                                                // #427 | :     call uFGd
                bDraw();                                                             // #428 |       call bDrw
            }                                                                        // #429 | :     goto #485

            // type: GOTO | called: 1x
            function processLock() {
                if (_.flagGameOver) {                                                // #430 | pLck: if (!x2D) goto #432
                    return;                                                          // #431 |       goto #449
                }                                                                    //      |
                if (_.flagGrounded) {                                                // #432 | :     if (!x2E) goto #434
                } else {                                                             // #433 |       goto #435
                    return;                                                          // #434 | :     goto #449
                }                                                                    //      |
                if (_.timerLock) {                                                   // #435 | :     if (!x3B) goto #440
                    _.$aluA = _.timerLock;                                           // #436 |       x01 = x3B
                    _.$aluB = _.$data = 1;                                           // #437 |       x02 = x00 = 0x01
                    _.timerLock = _.$aluSub;                                         // #438 |       x3B = x04
                    return;                                                          // #439 |       goto #449
                }                                                                    //      |
                displayFullRowsClear();                                              // #440 | :     goto dRCl
                bNew();                                                              // #441 | :     call bNew
                bIsColliding();                                                      // #442 |       call bCol
                if (_.a) {                                                           // #443 |       if (!x29) goto #446
                    _.flagGameOver = _.$data = 1;                                    // #444 |       x2D = x00 = 0x01
                } else {                                                             // #445 |       goto #447
                    updateFlagGrounded();                                            // #446 | :     call uFGd
                }                                                                    //      |
                bDraw();                                                             // #447 | :     call bDrw
                _.timerAutoDown = _.autoDownDelay;                                   // #448 |       x3A = x3C
            }                                                                        // #449 | :     goto #486

            // type: GOTO | called: 1x
            function processTimeMs() {
                _.x = _.timeMsSnapshot;                                              // #450 | pTMs: x2B = x3E
                _.timeMsSnapshot = _.$timeMs;                                        // #451 |       x3E = x12
                _.$aluA = _.timeMsSnapshot;                                          // #452 |       x01 = x3E
                _.$aluB = _.x;                                                       // #453 |       x02 = x2B
                _.y = _.$aluSub;                                                     // #454 |       x2C = x04
                _.$aluA = _.timeMsAcc;                                               // #455 |       x01 = x3F
                _.$aluB = _.y;                                                       // #456 |       x02 = x2C
                _.timeMsAcc = _.$aluAdd;                                             // #457 |       x3F = x03
            }                                                                        // #458 |       goto #477

            // type: GOTO | called: 1x
            function processRandomizer() {
                _.$aluA = _.bRandomShape;                                            // #459 | pRnd: x01 = x33
                _.$aluB = _.$data = DEFINE.B_SHAPES_STRIDE;                          // #460 |       x02 = x00 = 0x04
                _.bRandomShape = _.$aluAdd;                                          // #461 |       x33 = x03
                _.$aluA = _.$data = DEFINE.B_SHAPES_SCALED;                          // #462 |       x01 = x00 = 0x1C
                _.$aluB = _.bRandomShape;                                            // #463 |       x02 = x33
                if (_.$aluLte) {                                                     // #464 |       if (!x0C) goto #466
                    _.bRandomShape = _.$data = 0;                                    // #465 |       x33 = x00 = 0x00
                }                                                                    //      |
            }                                                                        // #466 | :     goto #478

            // type: ENTRY
            function $init() {
                _.bRandomShape = _.$data = DEFINE.B_RANDOM_SHAPE_INIT;               // #467 | init: x33 = x00 = 0x00
                _.keyRaw = _.$data = 0;                                              // #468 |       x35 = x00 = 0x00
                _.keyDownRaw = _.$data = 0;                                          // #469 |       x37 = x00 = 0x00
                _.timerKeyRepeat = _.$data = 0;                                      // #470 |       x38 = x00 = 0x00
                _.timerKeyDown = _.$data = 0;                                        // #471 |       x39 = x00 = 0x00
                actionNewGame();                                                     // #472 |       call aNew
                _.timeMsSnapshot = _.$timeMs;                                        // #473 |       x3E = x12
                _.timeMsAcc = _.$data = 0;                                           // #474 |       x3F = x00 = 0x00
            }                                                                        // #475 |       goto #492

            // type: ENTRY
            function $loop() {
                processTimeMs();                                                     // #476 | loop: goto pTMs
                processRandomizer();                                                 // #477 | :     goto pRnd
                while (true) {                                                       //      |
                    _.$aluA = _.$data = DEFINE.TIME_MS_PER_FRAME;                    // #478 | :     x01 = x00 = 0x11
                    _.$aluB = _.timeMsAcc;                                           // #479 |       x02 = x3F
                    if (!_.$aluLte) break;                                           // #480 |       if (!x0C) goto #490
                    processKeypad();                                                 // #481 |       goto pKpd
                    processKeypadDown();                                             // #482 | :     goto pKDn
                    processAutoDown();                                               // #483 | :     goto pADn
                    processActions();                                                // #484 | :     goto pAct
                    processLock();                                                   // #485 | :     goto pLck
                    _.$aluA = _.timeMsAcc;                                           // #486 | :     x01 = x3F
                    _.$aluB = _.$data = DEFINE.TIME_MS_PER_FRAME;                    // #487 |       x02 = x00 = 0x11
                    _.timeMsAcc = _.$aluSub;                                         // #488 |       x3F = x04
                }                                                                    // #489 |       goto #478
            }                                                                        // #490 | :     goto #493

                                                                                     // #491 | main: goto init
                                                                                     // #492 | :     goto loop
                                                                                     // #493 | :     goto #492
                                                                                     // #494 |       nop
                                                                                     // #495 |       nop
                                                                                     // #496 |       nop
                                                                                     // #497 |       nop
                                                                                     // #498 |       nop
                                                                                     // #499 |       nop
                                                                                     // #500 |       nop
                                                                                     // #501 |       nop
                                                                                     // #502 |       nop
                                                                                     // #503 |       nop
                                                                                     // #504 |       nop
                                                                                     // #505 |       nop
                                                                                     // #506 |       nop
                                                                                     // #507 |       nop
                                                                                     // #508 |       nop
                                                                                     // #509 |       nop
                                                                                     // #510 |       nop
                                                                                     // #511 |       nop

            // =========================================================================================================
            // JS ADAPTER
            // =========================================================================================================

            const maskWord = (name, value) => {
                if (!Number.isInteger(value)) {
                    throw new TypeError(`${name} (${value}) must be an integer`);
                }

                return value & DEFINE.WORD_MAX_VALUE;
            };

            return {
                sizeX: DEFINE.SIZE_X,
                sizeY: DEFINE.SIZE_Y,
                timeMsPerFrame: DEFINE.TIME_MS_PER_FRAME,
                wordMaxValue: DEFINE.WORD_MAX_VALUE,
                io: {
                    getKeypad: () => _.$keypad,
                    setKeypad: (value) => {
                        _.$keypad = maskWord('keypad', value);
                    },
                    getDisplay: (row) => {
                        if (!Number.isInteger(row) || row < 0 || row >= DEFINE.SIZE_Y) {
                            throw new RangeError(`row (${row}) must be an integer between 0 and ${DEFINE.SIZE_Y - 1}`);
                        }

                        return _[ADDRESS.$display00 + row];
                    },
                },
                entry: {
                    init: (timeMs) => {
                        _.$timeMs = maskWord('timeMs', timeMs);
                        $init();
                    },
                    loop: (timeMs) => {
                        _.$timeMs = maskWord('timeMs', timeMs);
                        $loop();
                    },
                },
            };
        }
    </script>

    <script>
        'use strict';

        class SimulationWrapper {
            containerElement;
            outputElement;
            inputElement;

            outputPixelElements;
            inputKeyElements;

            lastDisplay;
            lastKeypad;
            activeSources;

            containerId;
            inputKeys;
            program;

            maxDeltaMs;
            maxStepMs;
            lastTime;
            timeOffset;

            constructor(config) {
                this.outputPixelElements = [];
                this.inputKeyElements = [];

                this.lastDisplay = [];
                this.lastKeypad = 0;
                this.activeSources = [];

                this.containerId = config.containerId;
                this.inputKeys = config.inputKeys;
                this.program = config.program;

                this.maxDeltaMs = 250;
                this.maxStepMs = Math.max(1, this.program.wordMaxValue - this.program.timeMsPerFrame);
                this.lastTime = null;
                this.timeOffset = 0;

                this.animationFrame = this.animationFrame.bind(this);
            }

            renderOutput() {
                for (let y = 0; y < this.program.sizeY; y++) {
                    const row = this.program.io.getDisplay(y);
                    const prev = this.lastDisplay[y];

                    if (row === prev) {
                        continue;
                    }

                    const changed = row ^ prev;
                    this.lastDisplay[y] = row;

                    for (let x = 0; x < this.program.sizeX; x++) {
                        const mask = 1 << (this.program.sizeX - 1 - x);
                        if (changed & mask) {
                            const pixel = this.outputPixelElements[y * this.program.sizeX + x];
                            pixel.classList.toggle('active', Boolean(row & mask));
                        }
                    }
                }
            }

            renderInput() {
                const keypad = this.program.io.getKeypad();

                if (keypad === this.lastKeypad) {
                    return;
                }
                this.lastKeypad = keypad;

                this.inputKeys.forEach((keyDefinition, index) => {
                    const isHigh = Boolean((keypad >>> keyDefinition.bit) & 1);
                    this.inputKeyElements[index].classList.toggle('pressed', isHigh);
                });
            }

            createHTMLElementsOutput() {
                this.containerElement.style.setProperty('--cols', this.program.sizeX);
                this.containerElement.style.setProperty('--rows', this.program.sizeY);

                this.outputElement = document.createElement('div');
                this.outputElement.classList.add('output');
                this.outputPixelElements = [];
                this.lastDisplay = new Array(this.program.sizeY).fill(0);

                for (let i = 0; i < this.program.sizeX * this.program.sizeY; i++) {
                    const divElement = document.createElement('div');
                    this.outputElement.append(divElement);
                    this.outputPixelElements.push(divElement);
                }

                this.containerElement.append(this.outputElement);
            }

            createHTMLElementsInput() {
                this.containerElement.style.setProperty('--keys', this.inputKeys.length);

                this.inputElement = document.createElement('div');
                this.inputElement.classList.add('input');
                this.containerElement.append(this.inputElement);
                this.inputKeyElements = [];
                this.lastKeypad = 0;
                this.activeSources = this.inputKeys.map(() => new Set());

                this.inputKeys.forEach((keyDefinition) => {
                    const inputKeyElement = document.createElement('button');
                    const labelElement = document.createElement('span');

                    inputKeyElement.type = 'button';
                    labelElement.textContent = keyDefinition.label;

                    if (keyDefinition.label.length === 1) {
                        inputKeyElement.classList.add('icon');
                    }

                    if (keyDefinition.rotate) {
                        labelElement.style.rotate = `${keyDefinition.rotate}deg`;
                    }

                    inputKeyElement.append(labelElement);
                    this.inputElement.append(inputKeyElement);
                    this.inputKeyElements.push(inputKeyElement);
                });
            }

            bitSet(value, position) {
                return (1 << position) | value;
            }

            bitClear(value, position) {
                return ~(1 << position) & value;
            }

            inputHandler(event, code, isUp, source = code) {
                const keyIndex = this.inputKeys.findIndex((key) => key.codes.includes(code));

                if (keyIndex === -1) {
                    return;
                }

                if (event.cancelable) {
                    event.preventDefault();
                }

                if (!isUp && event.repeat) {
                    return;
                }

                const sources = this.activeSources[keyIndex];

                if (isUp) {
                    sources.delete(source);
                } else {
                    sources.add(source);
                }

                const { bit } = this.inputKeys[keyIndex];
                const keypad = this.program.io.getKeypad();
                this.program.io.setKeypad(
                    sources.size > 0
                        ? this.bitSet(keypad, bit)
                        : this.bitClear(keypad, bit)
                );

                this.renderInput();
            }

            registerEvents() {
                const clearKeypad = () => {
                    this.activeSources.forEach((sources) => sources.clear());
                    this.program.io.setKeypad(0);
                    this.renderInput();
                };

                document.addEventListener('keydown', (event) => {
                    if (event.ctrlKey || event.metaKey || event.altKey) {
                        return;
                    }
                    this.inputHandler(event, event.code, false);
                });
                document.addEventListener('keyup', (event) => this.inputHandler(event, event.code, true));
                window.addEventListener('blur', clearKeypad);
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'hidden') {
                        clearKeypad();
                    }
                });

                this.inputKeyElements.forEach((element, index) => {
                    const code = this.inputKeys[index].codes[0];
                    const onUp = (event) => this.inputHandler(event, code, true, `pointer:${event.pointerId}`);

                    element.addEventListener('pointerdown', (event) => {
                        if (event.button !== 0) {
                            return;
                        }
                        element.setPointerCapture(event.pointerId);
                        this.inputHandler(event, code, false, `pointer:${event.pointerId}`);
                    });
                    element.addEventListener('pointerup', onUp);
                    element.addEventListener('pointercancel', onUp);
                    element.addEventListener('contextmenu', (event) => event.preventDefault());
                });
            }

            callInit(time) {
                this.program.entry.init(Math.round(time));
            }

            callLoop(time) {
                this.program.entry.loop(Math.round(time));
            }

            step(time) {
                if (this.lastTime === null) {
                    this.lastTime = time;
                    this.callInit(time);
                    this.callLoop(time);
                } else {
                    const prevTime = this.lastTime;
                    const delta = time - prevTime;

                    if (delta <= 0) {
                        return;
                    }

                    this.lastTime = time;

                    if (delta > this.maxDeltaMs || document.visibilityState === 'hidden') {
                        this.timeOffset += delta;
                        return;
                    }

                    const targetTime = time - this.timeOffset;
                    let simTime = prevTime - this.timeOffset;

                    while (simTime < targetTime) {
                        simTime = Math.min(simTime + this.maxStepMs, targetTime);
                        this.callLoop(simTime);
                    }
                }

                this.renderOutput();
            }

            animationFrame(time) {
                this.step(time);
                requestAnimationFrame(this.animationFrame);
            }

            run() {
                this.containerElement = document.getElementById(this.containerId);

                if (!this.containerElement) {
                    return;
                }

                this.containerElement.classList.add('simulation-wrapper');
                this.createHTMLElementsOutput();
                this.createHTMLElementsInput();
                this.registerEvents();

                requestAnimationFrame(this.animationFrame);
            }
        }
    </script>

    <style>
        :root {
            --color-bg: #6e8573;
            --color-surface: rgba(6, 16, 6, 0.06);
            --color-ink: #061006;
            --color-link-border: rgba(6, 16, 6, 0.4);
            --color-link-hover: #7b9380;

            --board-min-width: 200px;
            --board-width: 340px;
            --board-max-width: 440px;
            --viewport-reserved: 112px;

            --space-page: 16px;
            --space-section: 12px;
            --space-gap: 6px;
            --space-simulations-gap: 24px;
            --space-output: 4px;
            --radius: 3px;

            --border-output: 3px;
            --border-input: 2px;
            --border-link: 1px;

            --pixel-border-min: 2px;
            --pixel-border-ratio: 0.138;
            --pixel-outer-margin: 0.026;
            --pixel-inner-gap: 0.099;
            --pixel-off-opacity: 0.05;

            --font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Consolas, monospace;
            --font-size-button: clamp(12px, 5cqw, 20px);
            --font-size-icon: clamp(22px, 9.5cqw, 40px);
            --font-size-footer: 12px;
            --footer-line-height: 1.6;
            --footer-opacity: 0.78;
        }

        *,
        *::before,
        *::after {
            box-sizing: border-box;
        }

        html,
        body {
            margin: 0;
            padding: 0;
        }

        body {
            padding: var(--space-page);
            background-color: var(--color-bg);
            color: var(--color-ink);
            font-family: var(--font-family);
        }

        .simulations {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: var(--space-simulations-gap);
        }

        .simulation-wrapper {
            --cols: 8;
            --rows: 16;
            --keys: 5;
            container-type: inline-size;
            width: min(var(--board-width), 100%);

            &.fit-viewport {
                width: min(
                    100%,
                    clamp(
                        var(--board-min-width),
                        calc((100dvh - var(--viewport-reserved)) / (var(--rows) / var(--cols) + 1 / var(--keys))),
                        var(--board-max-width)
                    )
                );
            }

            .output {
                --cell: calc((100cqw - var(--border-output) * 2 - var(--space-output) * 2) / var(--cols));
                display: grid;
                grid-template-columns: repeat(var(--cols), 1fr);
                grid-auto-rows: var(--cell);
                padding: var(--space-output);
                border: var(--border-output) solid var(--color-ink);
                border-radius: var(--radius);
                background-color: var(--color-surface);
                contain: layout style paint;

                & > div {
                    margin: calc(var(--cell) * var(--pixel-outer-margin));
                    border: max(
                        var(--pixel-border-min),
                        calc(var(--cell) * var(--pixel-border-ratio))
                    ) solid var(--color-ink);
                    padding: max(1px, calc(var(--cell) * var(--pixel-inner-gap)));
                    background-color: var(--color-ink);
                    background-clip: content-box;
                    opacity: var(--pixel-off-opacity);

                    &.active {
                        opacity: 0.999;
                    }
                }
            }

            .input {
                margin-top: var(--space-section);
                display: flex;
                gap: var(--space-gap);

                & > button {
                    flex: 1;
                    min-width: 0;
                    aspect-ratio: 1;
                    padding: 0;
                    background-color: var(--color-surface);
                    color: inherit;
                    font-family: inherit;
                    font-size: var(--font-size-button);
                    font-weight: bold;
                    line-height: 1;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: var(--border-input) solid var(--color-ink);
                    border-radius: var(--radius);
                    cursor: pointer;

                    user-select: none;
                    -webkit-user-select: none;
                    -webkit-touch-callout: none;
                    touch-action: none;

                    &.icon {
                        font-size: var(--font-size-icon);
                    }

                    &.pressed {
                        background-color: var(--color-ink);
                        color: var(--color-bg);
                    }

                    &:focus-visible {
                        outline: var(--border-input) solid var(--color-ink);
                        outline-offset: 2px;
                    }
                }
            }
        }

        footer {
            margin-top: var(--space-section);
            text-align: center;
            font-size: var(--font-size-footer);
            line-height: var(--footer-line-height);
            opacity: var(--footer-opacity);

            a {
                color: var(--color-ink);
                text-decoration: none;
                border-bottom: var(--border-link) solid var(--color-link-border);

                &:hover {
                    border-bottom-color: var(--color-link-hover);
                }
            }
        }

        .fps-probe {
            position: fixed;
            left: 50%;
            top: 50%;
            z-index: 9999;
            width: min(320px, calc(100vw - 32px));
            padding: 14px 18px;
            border: var(--border-input) solid var(--color-bg);
            border-radius: 10px;
            background-color: var(--color-ink);
            color: var(--color-bg);
            font-size: 18px;
            font-weight: bold;
            line-height: 1.35;
            text-align: center;
            white-space: nowrap;
            pointer-events: none;
            transform: translate3d(-50%, -50%, 0);

            .track {
                height: 12px;
                margin-top: 10px;
                border: var(--border-input) solid var(--color-bg);
                border-radius: 4px;
                overflow: hidden;
            }

            .fill {
                width: 100%;
                height: 100%;
                background-color: var(--color-bg);
                transform: scaleX(0);
                transform-origin: left center;
                will-change: transform;
            }
        }
    </style>

    <script>
        'use strict';

        const COMMON_FPS = [30, 60, 75, 90, 120, 144, 165, 180, 240, 360, 480, 500, 540, 750, 1000];

        function snapFps(rawFps) {
            const closest = COMMON_FPS.reduce((best, rate) => (
                Math.abs(rawFps - rate) < Math.abs(rawFps - best) ? rate : best
            ));
            const tolerance = Math.max(4, closest * 0.03);

            return Math.abs(rawFps - closest) <= tolerance ? closest : Math.round(rawFps);
        }

        function detectStartupFps(sampleFrames = 60, fallbackFps = 60) {
            return new Promise((resolve) => {
                const probe = document.createElement('div');
                probe.className = 'fps-probe';
                probe.setAttribute('aria-live', 'polite');
                probe.innerHTML = '<div>Detecting FPS...</div><div class="track"><div class="fill"></div></div>';

                const fill = probe.querySelector('.fill');
                document.body.append(probe);

                const deltas = [];
                const maxSkipped = 10;
                let skipped = 0;
                let prevTime = null;

                function step(now) {
                    if (prevTime !== null) {
                        const dt = now - prevTime;

                        if (dt > 0.4 && dt < 200) {
                            deltas.push(dt);
                        } else {
                            skipped++;
                        }
                    }

                    prevTime = now;
                    fill.style.transform = `scaleX(${Math.min(1, deltas.length / sampleFrames)})`;

                    if (deltas.length < sampleFrames && skipped < maxSkipped) {
                        requestAnimationFrame(step);
                        return;
                    }

                    probe.remove();

                    if (deltas.length === 0) {
                        resolve(fallbackFps);
                        return;
                    }

                    deltas.sort((a, b) => a - b);

                    const medianMs = deltas[Math.floor(deltas.length / 2)];
                    const rawFps = 1000 / medianMs;
                    const snappedFps = snapFps(rawFps);
                    const clampedFps = Math.min(1000, Math.max(1, snappedFps));

                    resolve(clampedFps);
                }

                requestAnimationFrame(step);
            });
        }

        function watchFps(onUpdate, intervalMs = 1000) {
            let frames = 0;
            let lastTime = null;

            function tick(now) {
                if (lastTime === null) {
                    lastTime = now;
                } else {
                    frames++;
                    const elapsed = now - lastTime;

                    if (elapsed >= intervalMs) {
                        onUpdate(Math.round((frames * 1000) / elapsed));
                        frames = 0;
                        lastTime = now;
                    }
                }

                requestAnimationFrame(tick);
            }

            requestAnimationFrame(tick);
        }
    </script>

    <script>
        'use strict';

        document.addEventListener('DOMContentLoaded', async () => {
            const gameFpsElement = document.getElementById('fps-game');
            const gameMsElement  = document.getElementById('ms-game');
            const displayElement = document.getElementById('fps-display');

            const fpsOverride = null;  // set to null to use monitor refresh rate
            const targetFps = fpsOverride ?? await detectStartupFps();
            const ARROW = '\u25BC';

            const simulationWrappers = [
                'simulation-wrapper-1',
                // 'simulation-wrapper-2',
            ].map((containerId) => new SimulationWrapper({
                containerId,
                inputKeys: [
                    { codes: ['ArrowLeft',  'KeyA'], label: ARROW, bit: 1, rotate: 90  },  // KEY_LEFT      = 1
                    { codes: ['ArrowUp',    'KeyW'], label: 'R',   bit: 3              },  // KEY_ROTATE    = 3
                    { codes: ['Space'             ], label: 'NEW', bit: 4              },  // KEY_NEW_GAME  = 4
                    { codes: ['ArrowDown',  'KeyS'], label: ARROW, bit: 0              },  // KEY_DOWN_MASK = 0b00001
                    { codes: ['ArrowRight', 'KeyD'], label: ARROW, bit: 2, rotate: -90 },  // KEY_RIGHT     = 2
                ],
                program: createBareBlocks({
                    wordSize: 10,  // 10-bit covers the full 1..1000 fps range; 6-bit works for 16..64 fps (with sizeX: 6)
                    sizeX: 8,
                    sizeY: 16,
                    targetFps,
                }),
            }));

            simulationWrappers.forEach((wrapper) => wrapper.run());

            if (simulationWrappers.length > 0) {
                const { timeMsPerFrame } = simulationWrappers[0].program;

                if (gameFpsElement) {
                    gameFpsElement.textContent = (1000 / timeMsPerFrame).toFixed(1);
                }

                if (gameMsElement) {
                    gameMsElement.textContent = timeMsPerFrame;
                }
            }

            if (displayElement) {
                watchFps((fps) => {
                    displayElement.textContent = fps;
                });
            }
        });
    </script>
</head>

<body>
    <main class="simulations">
        <div id="simulation-wrapper-1" class="fit-viewport"></div>
        <!-- <div id="simulation-wrapper-2" class="fit-viewport"></div> -->
    </main>

    <footer>
        <div>
            Use Arrows/WSAD &amp; Space
        </div>
        <div>
            Game: <span id="fps-game">--</span> fps (<span id="ms-game">--</span> ms)
            |
            Display: <span id="fps-display">--</span> fps
        </div>
        <div>
            <a href="https://github.com/robertrypula/bare-blocks" target="_blank" rel="noopener noreferrer">
                https://github.com/robertrypula/bare-blocks
            </a>
        </div>
    </footer>
</body>
</html>
