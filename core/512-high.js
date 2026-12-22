// =============================================================================================================
//
//                  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
//                 | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
//                 |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
//                 | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
//                 |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                                        Bare Blocks Game (512-high)
//
//                                https://github.com/robertrypula/bare-blocks
//                                       (c) Robert Rypuła 2022 - 2026
//
// =============================================================================================================

'use strict';

function createBareBlocks512High(config = {}) {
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
    DEFINE.WORD_SIZE               = config.wordSize;
    DEFINE.WORD_MAX_VALUE          = (1 << DEFINE.WORD_SIZE) - 1;

    // display
    DEFINE.SIZE_X                  = config.sizeX;
    DEFINE.SIZE_Y                  = config.sizeY;
    DEFINE.SIZE_X_M1               = DEFINE.SIZE_X - 1;
    DEFINE.ROW_FULL                = (1 << DEFINE.SIZE_X) - 1;
    DEFINE.ROW_EMPTY               = 0;

    // block
    DEFINE.B_SHAPES_STRIDE         = 4;  // 4 ROM rows (pixel vectors) per shape
    DEFINE.B_SHAPES_SCALED         = 7 * DEFINE.B_SHAPES_STRIDE;
    DEFINE.B_SHAPE_I               = 0 * DEFINE.B_SHAPES_STRIDE;
    DEFINE.B_RANDOM_SHAPE_INIT     = DEFINE.B_SHAPE_I;
    DEFINE.B_ROTATION_NORTH        = 0;
    DEFINE.B_ROTATION_SOUTH        = 2;
    DEFINE.B_NEW_X                 = Math.floor((DEFINE.SIZE_X - 4) / 2);
    DEFINE.B_NEW_Y                 = 0;
    DEFINE.B_NEW_R                 = DEFINE.B_ROTATION_NORTH;

    // keypad
    DEFINE.KEY_DOWN                = 0b00001;
    DEFINE.KEY_LEFT                = 0b00010;
    DEFINE.KEY_RIGHT               = 0b00100;
    DEFINE.KEY_ROTATE              = 0b01000;
    DEFINE.KEY_NEW_GAME            = 0b10000;

    // timing                                          fps examples: 100 60 50 40 25 20 10  8  5  4  2  1
    DEFINE.REPEAT_DEFAULT          = msToFrames(500);     // frames:  50 30 25 20 13 10  5  4  3  2  1  1
    DEFINE.REPEAT_DELAY_DOWN       = msToFrames(80);      // frames:   8  5  4  3  2  2  1  1  1  1  1  1
    DEFINE.REPEAT_DELAY_LR         = msToFrames(160);     // frames:  16 10  8  6  4  3  2  1  1  1  1  1
    DEFINE.REPEAT_RATE_DOWN        = msToFrames(32);      // frames:   3  2  2  1  1  1  1  1  1  1  1  1
    DEFINE.REPEAT_RATE_LR          = msToFrames(48);      // frames:   5  3  2  2  1  1  1  1  1  1  1  1
    DEFINE.AUTO_DOWN_DELAY_MAX     = msToFrames(1000);    // frames: 100 60 50 40 25 20 10  8  5  4  2  1
    DEFINE.AUTO_DOWN_DELAY_MIN     = msToFrames(80);      // frames:   8  5  4  3  2  2  1  1  1  1  1  1
    DEFINE.AUTO_DOWN_DELAY_STEP    = msToFrames(16);      // frames:   2  1  1  1  1  1  1  1  1  1  1  1
    DEFINE.LOCK_DELAY              = msToFrames(500);     // frames:  50 30 25 20 13 10  5  4  3  2  1  1
    DEFINE.LOCK_MOVES_MAX          = 15;
    DEFINE.AUTO_DOWN_DELAY_CLAMP   = DEFINE.AUTO_DOWN_DELAY_MIN + DEFINE.AUTO_DOWN_DELAY_STEP;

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
    let keyDownRaw;
    let timerKey;
    let timerKeyDown;
    let timerAutoDown;
    let timerLock;
    let autoDownDelay;
    let lockMoves;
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

    function updateAutoDownDelay() {                                                  // type: GOTO | called: 1x
        if (DEFINE.AUTO_DOWN_DELAY_CLAMP < autoDownDelay) {
            autoDownDelay -= DEFINE.AUTO_DOWN_DELAY_STEP;
        } else {
            autoDownDelay = DEFINE.AUTO_DOWN_DELAY_MIN;
        }
    }

    function displayFullRowsClear() {                                                 // type: GOTO | called: 1x
        i = DEFINE.SIZE_Y;
        y = DEFINE.SIZE_Y;

        do {
            i--;
            a = display[i];

            if (a === DEFINE.ROW_FULL) {
                updateAutoDownDelay();
            } else {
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

    function bIsColliding() {                                                    // type: CALL/RET | called: 10x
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

    function bWallKick() {                                                            // type: GOTO | called: 1x
        bX--;
        bIsColliding();
        if (!a) {
            return;
        }
        bX++;

        bX++;
        bIsColliding();
        if (!a) {
            return;
        }
        bX--;

        if (!(bS === DEFINE.B_SHAPE_I)) {
            return;
        }

        if (bR === DEFINE.B_ROTATION_NORTH) {
            bX -= 2;
            bIsColliding();
            if (!a) {
                return;
            }
            bX += 2;
        } else if (bR === DEFINE.B_ROTATION_SOUTH) {
            bX += 2;
            bIsColliding();
            if (!a) {
                return;
            }
            bX -= 2;
        }
    }

    function bNew() {                                                             // type: CALL/RET | called: 2x
        bX = DEFINE.B_NEW_X;
        bY = DEFINE.B_NEW_Y;
        bR = DEFINE.B_NEW_R;
        bS = bRandomShape;
        timerAutoDown = autoDownDelay;
        timerLock = DEFINE.LOCK_DELAY;
        lockMoves = DEFINE.LOCK_MOVES_MAX;
    }

    function updateFlagGrounded() {                                               // type: CALL/RET | called: 2x
        bY++;
        bIsColliding();
        bY--;
        flagGrounded = a;
    }

    function updateLockDelay() {                                                      // type: GOTO | called: 1x
        if (timerLock < DEFINE.LOCK_DELAY && lockMoves) {
            timerLock = DEFINE.LOCK_DELAY;
            lockMoves--;
        }
    }

    function actionNewGame() {                                                    // type: CALL/RET | called: 2x
        displayClear();
        autoDownDelay = DEFINE.AUTO_DOWN_DELAY_MAX;
        bNew();
        bDraw();

        flagGrounded = 0;
        flagRunning = 1;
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
            bWallKick();
        }

        if (a) {
            bR = (bR - 1) & 0x3;
        }
    }

    function actionDown() {                                                           // type: GOTO | called: 1x
        bY++;
        bIsColliding();

        if (a) {
            bY--;
        } else {
            timerLock = DEFINE.LOCK_DELAY;
            lockMoves = DEFINE.LOCK_MOVES_MAX;
        }
    }

    function updateKeyRaw() {                                                         // type: GOTO | called: 1x
        keyRaw = 0;

        if (keypad & DEFINE.KEY_LEFT) {
            keyRaw = DEFINE.KEY_LEFT;
        }

        if (keypad & DEFINE.KEY_RIGHT) {
            keyRaw = DEFINE.KEY_RIGHT;
        }

        if (keypad & DEFINE.KEY_ROTATE) {
            keyRaw = DEFINE.KEY_ROTATE;
        }

        if (keypad & DEFINE.KEY_NEW_GAME) {
            keyRaw = DEFINE.KEY_NEW_GAME;  // MSB wins: NEW_GAME > ROTATE > RIGHT > LEFT
        }
    }

    function updateTimerKey() {                                                   // type: CALL/RET | called: 2x
        timerKey = DEFINE.REPEAT_DEFAULT;

        if (key === DEFINE.KEY_LEFT || key === DEFINE.KEY_RIGHT) {
            timerKey = x;
        }
    }

    function processKeypad() {                                                        // type: GOTO | called: 1x
        a = keyRaw;
        updateKeyRaw();

        if (a === keyRaw) {  // a is previous keyRaw
            key = 0;

            if (keyRaw && timerKey === 0) {
                key = keyRaw;
                x = DEFINE.REPEAT_RATE_LR;
                updateTimerKey();
            }
        } else {
            key = keyRaw;
            x = DEFINE.REPEAT_DELAY_LR;
            updateTimerKey();
        }

        if (timerKey) {
            timerKey--;
        }
    }

    function processKeypadDown() {                                                    // type: GOTO | called: 1x
        a = keyDownRaw;
        keyDownRaw = keypad & DEFINE.KEY_DOWN;

        if (a === keyDownRaw) {  // a is previous keyDownRaw
            keyDown = 0;

            if (keyDownRaw && timerKeyDown === 0) {
                keyDown = 1;
                timerKeyDown = DEFINE.REPEAT_RATE_DOWN;
            }
        } else {
            keyDown = keyDownRaw;
            timerKeyDown = DEFINE.REPEAT_DELAY_DOWN;
        }

        if (timerKeyDown) {
            timerKeyDown--;
        }
    }

    function processAutoDown() {                                                      // type: GOTO | called: 1x
        if (!flagRunning) {
            return;
        }

        if (keyDown) {
            timerAutoDown = autoDownDelay;
        } else if (timerAutoDown === 0) {
            keyDown = 1;
            timerAutoDown = autoDownDelay;
        }

        if (timerAutoDown) {
            timerAutoDown--;
        }
    }

    function processActions() {                                                       // type: GOTO | called: 1x
        if (!key && !keyDown) {
            return;
        }

        if (key === DEFINE.KEY_NEW_GAME) {
            actionNewGame();
            return;
        }

        if (!flagRunning) {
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

        updateFlagGrounded();
        bDraw();
    }

    function processLock() {                                                          // type: GOTO | called: 1x
        if (!flagRunning || !flagGrounded) {
            return;
        }

        if (timerLock) {
            timerLock--;
            return;
        }

        displayFullRowsClear();
        bNew();
        bIsColliding();

        if (a) {
            flagRunning = 0;
        } else {
            updateFlagGrounded();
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
        keyDownRaw = 0;
        timerKey = 0;
        timerKeyDown = 0;
        actionNewGame();

        tickLast = tick;
    }

    function loop() {                                                                             // type: ENTRY
        processRandomizer();

        while (!(tick === tickLast)) {
            processKeypad();
            processKeypadDown();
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
