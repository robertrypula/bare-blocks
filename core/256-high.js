// =============================================================================================================
//
//                  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
//                 | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
//                 |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
//                 | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
//                 |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                                        Bare Blocks Game (256-high)
//
//                                https://github.com/robertrypula/bare-blocks
//                                       (c) Robert Rypuła 2022 - 2026
//
// =============================================================================================================

'use strict';

function createBareBlocks256High(config = {}) {
    config = { ...config };

    const initInt = (name, fallback, min, max) => {
        const value = config[name] === undefined ? fallback : config[name];

        if (!Number.isInteger(value) || value < min || value > max) {
            throw new RangeError(`${name} (${value}) must be an integer between ${min} and ${max}`);
        }

        config[name] = value;
    };

    initInt('wordSize',  30, 5, 30);
    initInt('targetFps', 60, 1, 1000);
    initInt('sizeX',     Math.min(8, config.wordSize), 5, config.wordSize);
    initInt('sizeY',     16, 6, 28);

    const msToFrames = (ms) => Math.max(1, Math.round((ms * config.targetFps) / 1000));

    // =========================================================================================================
    // DEFINES
    // =========================================================================================================

    const DEFINE = {};

    // word
    DEFINE.WORD_SIZE           = config.wordSize;
    DEFINE.WORD_MAX_VALUE      = (1 << DEFINE.WORD_SIZE) - 1;

    // display
    DEFINE.SIZE_X              = config.sizeX;
    DEFINE.SIZE_Y              = config.sizeY;
    DEFINE.SIZE_X_M1           = DEFINE.SIZE_X - 1;
    DEFINE.ROW_FULL            = (1 << DEFINE.SIZE_X) - 1;
    DEFINE.ROW_EMPTY           = 0;

    // block
    DEFINE.B_SHAPES_STRIDE     = 4;  // 4 ROM rows (pixel vectors) per shape
    DEFINE.B_SHAPES_SCALED     = 7 * DEFINE.B_SHAPES_STRIDE;
    DEFINE.B_RANDOM_SHAPE_INIT = 0;
    DEFINE.B_NEW_X             = Math.floor((DEFINE.SIZE_X - 4) / 2);
    DEFINE.B_NEW_Y             = 0;
    DEFINE.B_NEW_R             = 0;

    // keypad
    DEFINE.KEY_DOWN            = 0b0001;
    DEFINE.KEY_LEFT            = 0b0010;
    DEFINE.KEY_RIGHT           = 0b0100;
    DEFINE.KEY_ROTATE          = 0b1000;

    // timing                                     fps examples: 100 60 50 40 25 20 10  8  5  4  2  1
    DEFINE.REPEAT_DELAY        = msToFrames(160);    // frames:  16 10  8  6  4  3  2  1  1  1  1  1
    DEFINE.REPEAT_RATE         = msToFrames(48);     // frames:   5  3  2  2  1  1  1  1  1  1  1  1
    DEFINE.AUTO_DOWN_DELAY     = msToFrames(1000);   // frames: 100 60 50 40 25 20 10  8  5  4  2  1

    for (const [name, value] of Object.entries(DEFINE)) {
        if (!Number.isInteger(value) || value < 0 || value > DEFINE.WORD_MAX_VALUE) {
            throw new RangeError(`DEFINE.${name} (${value}) is outside 0..${DEFINE.WORD_MAX_VALUE}`);
        }
    }

    Object.freeze(DEFINE);

    // console.log(DEFINE);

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
    // VARIABLES
    // =========================================================================================================

    // I/O
    const display = [  // default 16 rows (resized when length !== SIZE_Y)
        0b00000000,    // row #0
        0b00000000,    // row #1
        0b00000000,    // row #2
        0b00000000,    // row #3
        0b00000000,    // row #4
        0b00000000,    // row #5
        0b00000000,    // row #6
        0b00000000,    // row #7
        0b00000000,    // row #8
        0b00000000,    // row #9
        0b00000000,    // row #10
        0b00000000,    // row #11
        0b00000000,    // row #12
        0b00000000,    // row #13
        0b00000000,    // row #14
        0b00000000,    // row #15
    ];
    let keypad = 0;
    let tick;

    // scratch
    let a;
    let i;
    let y;
    let x;

    // state
    let bX;
    let bY;
    let bR;
    let bS;
    let bRandomShape;
    let key;
    let keyRaw;
    let keyDown;
    let timerKey;
    let timerAutoDown;
    let tickLast;
    let flagRunning;
    let flagGrounded;

    // =========================================================================================================
    // CODE
    // =========================================================================================================

    function pixelSet() {                                                             // type: GOTO | called: 1x
        display[y] = a | display[y];
    }

    function pixelClear() {                                                           // type: GOTO | called: 1x
        a = ~a;
        display[y] = a & display[y];
    }

    function pixelRead() {                                                            // type: GOTO | called: 1x
        // no '< 0' check needed - unsigned wraparound in bPixelPrepare() maps negatives to high values
        if (x < DEFINE.SIZE_X && y < DEFINE.SIZE_Y) {
            a = a & display[y];
        } else {
            a = 1;
        }
    }

    function displayClearTop() {                                                  // type: CALL/RET | called: 2x
        while (y) {
            y--;
            display[y] = DEFINE.ROW_EMPTY;
        }
    }

    function displayFullRowsClear() {                                                 // type: GOTO | called: 1x
        i = DEFINE.SIZE_Y;
        y = DEFINE.SIZE_Y;

        do {
            i--;
            a = display[i];

            if (!(a === DEFINE.ROW_FULL)) {
                y--;
                display[y] = a;
            }
        } while (i);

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

        do {
            i--;
            bPixelPrepare();
            pixelSet();
        } while (i);
    }

    function bErase() {                                                               // type: GOTO | called: 1x
        i = 4;

        do {
            i--;
            bPixelPrepare();
            pixelClear();
        } while (i);
    }

    function bIsColliding() {                                                     // type: CALL/RET | called: 5x
        i = 4;

        do {
            i--;
            bPixelPrepare();
            pixelRead();

            if (a) {
                return;
            }
        } while (i);
    }

    function bNew() {                                                             // type: CALL/RET | called: 2x
        bX = DEFINE.B_NEW_X;
        bY = DEFINE.B_NEW_Y;
        bR = DEFINE.B_NEW_R;
        bS = bRandomShape;
        timerAutoDown = DEFINE.AUTO_DOWN_DELAY;
        flagGrounded = 0;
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
            bR = (bR - 1) & 0x3;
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
        keyDown = keypad & DEFINE.KEY_DOWN;
        a = keyRaw;
        keyRaw = 0;

        if (keypad & DEFINE.KEY_LEFT) {
            keyRaw = DEFINE.KEY_LEFT;
        }
        if (keypad & DEFINE.KEY_RIGHT) {
            keyRaw = DEFINE.KEY_RIGHT;
        }
        if (keypad & DEFINE.KEY_ROTATE) {
            keyRaw = DEFINE.KEY_ROTATE;  // MSB wins: ROTATE > RIGHT > LEFT
        }

        if (a === keyRaw) {  // a is previous keyRaw
            key = 0;

            if (keyRaw && timerKey === 0) {
                key = keyRaw;
                timerKey = DEFINE.REPEAT_RATE;
            }
        } else {
            key = keyRaw;
            timerKey = DEFINE.REPEAT_DELAY;
        }

        if (timerKey) {
            timerKey--;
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

    function init() {                                                                             // type: ENTRY
        bRandomShape = DEFINE.B_RANDOM_SHAPE_INIT;
        keyRaw = 0;
        timerKey = 0;
        displayClear();
        bNew();
        bDraw();

        flagRunning = 1;
        tickLast = tick;
    }

    function loop() {                                                                             // type: ENTRY
        processRandomizer();

        while (!(tick === tickLast)) {
            if (!flagRunning) {
                break;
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

    if (display.length !== DEFINE.SIZE_Y) {
        display.length = DEFINE.SIZE_Y;
        display.fill(DEFINE.ROW_EMPTY);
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
            getKeypad: () => keypad,
            setKeypad: (value) => {
                keypad = maskWord('keypad', value);
            },
            getDisplay: (row) => {
                if (!Number.isInteger(row) || row < 0 || row >= DEFINE.SIZE_Y) {
                    throw new RangeError(`row (${row}) must be an integer between 0 and ${DEFINE.SIZE_Y - 1}`);
                }

                return display[row];
            },
        },
        entry: {
            init: (value) => {
                tick = maskWord('tick', value);
                init();
            },
            loop: (value) => {
                tick = maskWord('tick', value);
                loop();
            },
        },
    };
}
