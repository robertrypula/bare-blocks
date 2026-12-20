<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Bare Blocks Game (256-word) for microcontrollers or homemade CPUs</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <script>
        'use strict';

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

        function createBareBlocks(config = {}) {
            config = { ...config };

            const initInt = (name, fallback, min, max) => {
                const value = config[name] === undefined ? fallback : config[name];

                if (!Number.isInteger(value) || value < min || value > max) {
                    throw new RangeError(`${name} (${value}) must be an integer between ${min} and ${max}`);
                }

                config[name] = value;
            };

            initInt('wordSize',  30, 5, 30);
            initInt('targetFps',  8, 1, 16);
            initInt('sizeX',     Math.min(8, config.wordSize), 5, config.wordSize);
            initInt('sizeY',     16, 6, 28);

            const msToFrames = (ms) => Math.max(1, Math.round((ms * config.targetFps) / 1000));

            // wordSize | max uint | max sizeX | targetFps range
            // ---------+----------+-----------+-----------------
            // 10 bit+  |    1023+ |    10+    |  1 .. 16 fps
            //  9 bit   |     511  |     9     |  1 .. 16 fps
            //  8 bit   |     255  |     8     |  1 .. 16 fps
            //  7 bit   |     127  |     7     |  1 .. 16 fps
            //  6 bit   |      63  |     6     |  1 .. 16 fps
            //  5 bit   |      31  |     5     |  1 .. 16 fps

            // =========================================================================================================
            // DEFINES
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
            DEFINE.B_RANDOM_SHAPE_INIT     = 0;
            DEFINE.B_NEW_X                 = Math.floor((DEFINE.SIZE_X - 4) / 2);
            DEFINE.B_NEW_Y                 = 0;
            DEFINE.B_NEW_R                 = 0;

            // keypad
            DEFINE.KEY_DOWN                = 0b0001;
            DEFINE.KEY_LEFT                = 0b0010;
            DEFINE.KEY_RIGHT               = 0b0100;
            DEFINE.KEY_ROTATE              = 0b1000;

            // timing                                          fps examples: 16 12 10  8  6  5  4  2  1
            DEFINE.AUTO_DOWN_DELAY         = msToFrames(500);  // frames:     8  6  5  4  3  3  2  1  1

            for (const [name, value] of Object.entries(DEFINE)) {
                if (!Number.isInteger(value) || value < 0 || value > DEFINE.WORD_MAX_VALUE) {
                    throw new RangeError(`DEFINE.${name} (${value}) is outside 0..${DEFINE.WORD_MAX_VALUE}`);
                }
            }

            Object.freeze(DEFINE);

            // console.log(DEFINE);

            // =========================================================================================================
            // VARIABLES
            // =========================================================================================================

            // I/O
            let $tick = 0;
            let $keypad = 0;
            let $display = [  // default 16 rows (resized when length !== SIZE_Y)
                0b00000000,   // row #0
                0b00000000,   // row #1
                0b00000000,   // row #2
                0b00000000,   // row #3
                0b00000000,   // row #4
                0b00000000,   // row #5
                0b00000000,   // row #6
                0b00000000,   // row #7
                0b00000000,   // row #8
                0b00000000,   // row #9
                0b00000000,   // row #10
                0b00000000,   // row #11
                0b00000000,   // row #12
                0b00000000,   // row #13
                0b00000000,   // row #14
                0b00000000,   // row #15
            ];

            // scratch
            let a = 0;
            let i = 0;
            let x = 0;
            let y = 0;

            // state
            let flagRunning = 0;
            let flagGrounded = 0;
            let bX = 0;
            let bY = 0;
            let bR = 0;
            let bS = 0;
            let bRandomShape = 0;
            let key = 0;
            let keyDown = 0;
            let timerAutoDown = 0;
            let tickLast = 0;

            // =========================================================================================================
            // CONSTANTS
            // =========================================================================================================

            const B_SHAPES = [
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
            // CODE
            // =========================================================================================================

            function pixelSet() {                                                             // type: GOTO | called: 1x
                $display[y] = a | $display[y];
            }

            function pixelClear() {                                                           // type: GOTO | called: 1x
                a = ~a;
                $display[y] = a & $display[y];
            }

            function pixelRead() {                                                            // type: GOTO | called: 1x
                // no '< 0' check needed - unsigned wraparound in bPixelPrepare() maps negatives to high values
                if (x < DEFINE.SIZE_X && y < DEFINE.SIZE_Y) {
                    a = a & $display[y];
                } else {
                    a = 1;
                }
            }

            function displayClearTop() {                                                  // type: CALL/RET | called: 2x
                while (y) {
                    y--;
                    $display[y] = DEFINE.ROW_EMPTY;
                }
            }

            function displayFullRowsClear() {                                                 // type: GOTO | called: 1x
                i = DEFINE.SIZE_Y;
                y = DEFINE.SIZE_Y;

                while (i) {
                    i--;
                    a = $display[i];

                    if (a < DEFINE.ROW_FULL) {
                        y--;
                        $display[y] = a;
                    }
                }

                displayClearTop();
            }

            function displayClear() {                                                         // type: GOTO | called: 1x
                y = DEFINE.SIZE_Y;
                displayClearTop();
            }

            function bPixelPrepare() {                                                    // type: CALL/RET | called: 3x
                a = B_SHAPES[bS + i][bR];
                x = a >> 2;
                y = a & 0x3;
                x = (bX + x) & DEFINE.WORD_MAX_VALUE;  // remove '& DEFINE.WORD_MAX_VALUE' on real CPU
                y = (bY + y) & DEFINE.WORD_MAX_VALUE;  // remove '& DEFINE.WORD_MAX_VALUE' on real CPU
                a = DEFINE.SIZE_X_M1 - x;
                a = 1 << a;
            }

            function bDraw() {                                                            // type: CALL/RET | called: 3x
                i = 4;

                while (i) {
                    i--;
                    bPixelPrepare();
                    pixelSet();
                }
            }

            function bErase() {                                                               // type: GOTO | called: 1x
                i = 4;

                while (i) {
                    i--;
                    bPixelPrepare();
                    pixelClear();
                }
            }

            function bIsColliding() {                                                     // type: CALL/RET | called: 5x
                i = 4;

                while (i) {
                    i--;
                    bPixelPrepare();
                    pixelRead();

                    if (a) {
                        break;
                    }
                }
            }

            function bNew() {                                                             // type: CALL/RET | called: 2x
                bX = DEFINE.B_NEW_X;
                bY = DEFINE.B_NEW_Y;
                bR = DEFINE.B_NEW_R;
                bS = bRandomShape;
                flagGrounded = 0;
                timerAutoDown = DEFINE.AUTO_DOWN_DELAY;
            }

            function updateLockDelay() {                                                      // type: GOTO | called: 1x
                if (flagGrounded) {
                    timerAutoDown = DEFINE.AUTO_DOWN_DELAY;
                }
            }

            function actionLeft() {                                                           // type: GOTO | called: 1x
                bX--;
                bIsColliding();

                if (a) {
                    bX++;
                }
            }

            function actionRight() {                                                          // type: GOTO | called: 1x
                bX++;
                bIsColliding();

                if (a) {
                    bX--;
                }
            }

            function actionRotate() {                                                         // type: GOTO | called: 1x
                bR = (bR + 1) & 0x3;
                bIsColliding();

                if (a) {
                    bR = (bR + 3) & 0x3;
                }
            }

            function actionDown() {                                                           // type: GOTO | called: 1x
                bY++;
                bIsColliding();

                if (a) {
                    bY--;

                    if (flagGrounded) {
                        return;
                    }

                    flagGrounded = 1;
                } else {
                    flagGrounded = 0;
                }

                timerAutoDown = DEFINE.AUTO_DOWN_DELAY;
            }

            function processKeypad() {                                                        // type: GOTO | called: 1x
                keyDown = $keypad & DEFINE.KEY_DOWN;
                key = 0;

                if ($keypad & DEFINE.KEY_LEFT) {
                    key = DEFINE.KEY_LEFT;
                }

                if ($keypad & DEFINE.KEY_RIGHT) {
                    key = DEFINE.KEY_RIGHT;
                }

                if ($keypad & DEFINE.KEY_ROTATE) {
                    key = DEFINE.KEY_ROTATE;  // MSB wins: ROTATE > RIGHT > LEFT
                }
            }

            function processAutoDown() {                                                      // type: GOTO | called: 1x
                if (timerAutoDown) {
                    timerAutoDown--;
                }

                if (timerAutoDown === 0) {
                    keyDown = 1;
                }
            }

            function processActions() {                                                       // type: GOTO | called: 1x
                if (!key && !keyDown) {
                    return;
                }

                bErase();

                if (key) {
                    if (key === DEFINE.KEY_LEFT) {
                        actionLeft();
                    } else if (key === DEFINE.KEY_RIGHT) {
                        actionRight();
                    } else {
                        actionRotate();
                    }

                    if (!a) {
                        updateLockDelay();
                    }
                }

                if (keyDown) {
                    actionDown();
                }

                bDraw();
            }

            function processLock() {                                                          // type: GOTO | called: 1x
                if (!flagGrounded || timerAutoDown) {
                    return;
                }

                displayFullRowsClear();
                bNew();
                bIsColliding();

                if (a) {
                    flagRunning = 0;
                }

                bDraw();
            }

            function processRandomizer() {                                                    // type: GOTO | called: 1x
                bRandomShape += DEFINE.B_SHAPES_STRIDE;

                if (bRandomShape === DEFINE.B_SHAPES_SCALED) {
                    bRandomShape = 0;
                }
            }

            function $init() {                                                                            // type: ENTRY
                bRandomShape = DEFINE.B_RANDOM_SHAPE_INIT;
                displayClear();
                bNew();
                bDraw();

                flagRunning = 1;
                tickLast = $tick;
            }

            function $loop() {                                                                            // type: ENTRY
                processRandomizer();

                while (!($tick === tickLast)) {
                    if (!flagRunning) {
                        return;
                    }

                    processKeypad();
                    processAutoDown();
                    processActions();
                    processLock();

                    tickLast = (tickLast + 1) & DEFINE.WORD_MAX_VALUE;  // remove '& DEFINE.WORD_MAX_VALUE' on real CPU
                }
            }

            // =========================================================================================================
            // JS ADAPTER
            // =========================================================================================================

            if ($display.length !== DEFINE.SIZE_Y) {
                $display.length = DEFINE.SIZE_Y;
                $display.fill(DEFINE.ROW_EMPTY);
            }

            const maskWord = (name, value) => {
                if (!Number.isInteger(value)) {
                    throw new TypeError(`${name} (${value}) must be an integer`);
                }

                return value & DEFINE.WORD_MAX_VALUE;
            };

            return {
                sizeX: DEFINE.SIZE_X,
                sizeY: DEFINE.SIZE_Y,
                targetFps: config.targetFps,
                wordMaxValue: DEFINE.WORD_MAX_VALUE,
                io: {
                    getKeypad: () => $keypad,
                    setKeypad: (value) => {
                        $keypad = maskWord('keypad', value);
                    },
                    getDisplay: (row) => {
                        if (!Number.isInteger(row) || row < 0 || row >= DEFINE.SIZE_Y) {
                            throw new RangeError(`row (${row}) must be an integer between 0 and ${DEFINE.SIZE_Y - 1}`);
                        }

                        return $display[row];
                    },
                },
                entry: {
                    init: (tick) => {
                        $tick = maskWord('tick', tick);
                        $init();
                    },
                    loop: (tick) => {
                        $tick = maskWord('tick', tick);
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
            lastFrameTime;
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
                this.maxStepMs = Math.floor(1000 / this.program.targetFps);
                this.lastFrameTime = null;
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

            toTick(simTime) {
                return Math.floor((simTime * this.program.targetFps) / 1000);
            }

            callInit(simTime) {
                this.program.entry.init(this.toTick(simTime));
            }

            callLoop(simTime) {
                this.program.entry.loop(this.toTick(simTime));
            }

            step(frameTime) {
                if (this.lastFrameTime === null) {
                    this.lastFrameTime = frameTime;
                    const simTime = frameTime - this.timeOffset;
                    this.callInit(simTime);
                    this.callLoop(simTime);
                } else {
                    const prevFrameTime = this.lastFrameTime;
                    const delta = frameTime - prevFrameTime;

                    if (delta <= 0) {
                        return;
                    }

                    this.lastFrameTime = frameTime;

                    if (delta > this.maxDeltaMs || document.visibilityState === 'hidden') {
                        this.timeOffset += delta;
                        return;
                    }

                    const targetSimTime = frameTime - this.timeOffset;
                    let simTime = prevFrameTime - this.timeOffset;

                    while (simTime < targetSimTime) {
                        simTime = Math.min(simTime + this.maxStepMs, targetSimTime);
                        this.callLoop(simTime);
                    }
                }

                this.renderOutput();
            }

            animationFrame(frameTime) {
                this.step(frameTime);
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
            const tickMsElement  = document.getElementById('ms-tick');
            const displayElement = document.getElementById('fps-display');

            const fpsOverride = 8;  // set to null to use monitor refresh rate
            const targetFps = fpsOverride ?? await detectStartupFps();
            const ARROW = '\u25BC';

            const simulationWrappers = [
                'simulation-wrapper-1',
                // 'simulation-wrapper-2',
            ].map((containerId) => new SimulationWrapper({
                containerId,
                inputKeys: [
                    { codes: ['ArrowLeft',  'KeyA'], label: ARROW, bit: 1, rotate: 90  },  // KEY_LEFT   = 0b0010
                    { codes: ['ArrowUp',    'KeyW'], label: 'R',   bit: 3              },  // KEY_ROTATE = 0b1000
                    { codes: ['ArrowDown',  'KeyS'], label: ARROW, bit: 0              },  // KEY_DOWN   = 0b0001
                    { codes: ['ArrowRight', 'KeyD'], label: ARROW, bit: 2, rotate: -90 },  // KEY_RIGHT  = 0b0100
                ],
                program: createBareBlocks({
                    wordSize: 8,  // 5-bit covers the full 1..16 fps range
                    sizeX: 8,
                    sizeY: 16,
                    targetFps,
                }),
            }));

            simulationWrappers.forEach((wrapper) => wrapper.run());

            if (simulationWrappers.length > 0) {
                const { targetFps } = simulationWrappers[0].program;

                if (gameFpsElement) {
                    gameFpsElement.textContent = targetFps;
                }

                if (tickMsElement) {
                    tickMsElement.textContent = Number((1000 / targetFps).toFixed(1));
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
            Use Arrows/WSAD (reload page for new game)
        </div>
        <div>
            Game: <span id="fps-game">--</span> fps (<span id="ms-tick">--</span> ms tick)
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
