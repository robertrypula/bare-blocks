// =============================================================================================================
//
//                  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
//                 | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
//                 |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
//                 | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
//                 |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                                         Bare Blocks Game (512-low)
//
//                                https://github.com/robertrypula/bare-blocks
//                                       (c) Robert Rypuła 2022 - 2026
//
// =============================================================================================================

'use strict';

function createBareBlocks512Low(config = {}) {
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
    const randomWord = () => Math.floor(Math.random() * (1 << config.wordSize));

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

    const _ = [];        // unified CPU address space (64 slots: x00..x3F)
    const ADDRESS = {};  // CPU address map (name -> index in _)

    const ALU = Object.freeze({
        'TRUE': { op: 0x0, fn: () => 1 },                                            // 0000 | 82x
        '+':    { op: 0x1, fn: () => (_.aluA + _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0001 | 14x
        '-':    { op: 0x2, fn: () => (_.aluA - _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0010 | 22x
        '|':    { op: 0x3, fn: () => (_.aluA | _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0011 |  1x
        '&':    { op: 0x4, fn: () => (_.aluA & _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0100 | 10x
        '~':    { op: 0x5, fn: () => (~_.aluA)           & DEFINE.WORD_MAX_VALUE },  // 0101 |  1x
        '<<':   { op: 0x6, fn: () => (_.aluA << _.aluB)  & DEFINE.WORD_MAX_VALUE },  // 0110 |  1x
        '>>':   { op: 0x7, fn: () => (_.aluA >>> _.aluB) & DEFINE.WORD_MAX_VALUE },  // 0111 |  1x
        '==':   { op: 0x8, fn: () => (_.aluA === _.aluB ? 1 : 0) },                  // 1000 | 13x
        '<':    { op: 0x9, fn: () => (_.aluA < _.aluB   ? 1 : 0) },                  // 1001 |  4x
    });

    const DISPLAY = [  // default 16 rows (resized when length !== SIZE_Y)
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

    const alloc = (name, init = randomWord(), set) => {
        const addr = _.length;
        ADDRESS[name] = addr;
        _.push(init);
        Object.defineProperty(_, name, set
            ? { get: init, set }
            : typeof init === 'function'
                ? { get: init }
                : typeof init === 'object'
                    ? { value: init }
                    : { get: () => _[addr], set: (value) => { _[addr] = value; } }
        );
    };

    // core
    alloc('alu', new Proxy({}, { get: (t, k) => ALU[k].fn() }));               // x00 | 000000 | 149x
    alloc('aluA');                                                             // x01 | 000001 |  67x
    alloc('aluB');                                                             // x02 | 000010 |  66x
    alloc('_empty03');                                                         // x03 | 000011
    alloc('imm');                                                              // x04 | 000100 |  98x

    // I/O
    alloc('romRow');                                                           // x05 | 000101 |   1x
    alloc('romCol');                                                           // x06 | 000110 |   1x
    alloc('rom', () => B_SHAPES[_.romRow][_.romCol]);                          // x07 | 000111 |   1x
    alloc('ramRow');                                                           // x08 | 001000 |   6x
    alloc('ram', () => DISPLAY[_.ramRow], (v) => { DISPLAY[_.ramRow] = v; });  // x09 | 001001 |   8x
    alloc('keypad', 0);                                                        // x0A | 001010 |   5x
    alloc('tick');                                                             // x0B | 001011 |   2x
    alloc('_empty0C');                                                         // x0C | 001100
    alloc('_empty0D');                                                         // x0D | 001101
    alloc('_empty0E');                                                         // x0E | 001110
    alloc('_empty0F');                                                         // x0F | 001111

    // scratch
    alloc('a');                                                                // x10 | 010000 |  33x
    alloc('i');                                                                // x11 | 010001 |  18x
    alloc('y');                                                                // x12 | 010010 |  16x
    alloc('x');                                                                // x13 | 010011 |   8x
    alloc('_empty14');                                                         // x14 | 010100
    alloc('_empty15');                                                         // x15 | 010101
    alloc('_empty16');                                                         // x16 | 010110
    alloc('_empty17');                                                         // x17 | 010111
    alloc('_empty18');                                                         // x18 | 011000
    alloc('_empty19');                                                         // x19 | 011001
    alloc('_empty1A');                                                         // x1A | 011010
    alloc('_empty1B');                                                         // x1B | 011011
    alloc('_empty1C');                                                         // x1C | 011100
    alloc('_empty1D');                                                         // x1D | 011101
    alloc('_empty1E');                                                         // x1E | 011110
    alloc('_empty1F');                                                         // x1F | 011111

    // state
    alloc('bX');                                                               // x20 | 100000 |  26x
    alloc('bY');                                                               // x21 | 100001 |  10x
    alloc('bR');                                                               // x22 | 100010 |  12x
    alloc('bS');                                                               // x23 | 100011 |   3x
    alloc('bRandomShape');                                                     // x24 | 100100 |   6x
    alloc('key');                                                              // x25 | 100101 |  10x
    alloc('keyRaw');                                                           // x26 | 100110 |  11x
    alloc('keyDown');                                                          // x27 | 100111 |   7x
    alloc('keyDownRaw');                                                       // x28 | 101000 |   6x
    alloc('timerKey');                                                         // x29 | 101001 |   7x
    alloc('timerKeyDown');                                                     // x2A | 101010 |   7x
    alloc('timerAutoDown');                                                    // x2B | 101011 |   7x
    alloc('timerLock');                                                        // x2C | 101100 |   7x
    alloc('autoDownDelay');                                                    // x2D | 101101 |   8x
    alloc('lockMoves');                                                        // x2E | 101110 |   5x
    alloc('tickLast');                                                         // x2F | 101111 |   4x
    alloc('flagRunning');                                                      // x30 | 110000 |   5x
    alloc('flagGrounded');                                                     // x31 | 110001 |   3x
    alloc('_empty32');                                                         // x32 | 110010
    alloc('_empty33');                                                         // x33 | 110011
    alloc('_empty34');                                                         // x34 | 110100
    alloc('_empty35');                                                         // x35 | 110101
    alloc('_empty36');                                                         // x36 | 110110
    alloc('_empty37');                                                         // x37 | 110111
    alloc('_empty38');                                                         // x38 | 111000
    alloc('_empty39');                                                         // x39 | 111001
    alloc('_empty3A');                                                         // x3A | 111010
    alloc('_empty3B');                                                         // x3B | 111011
    alloc('_empty3C');                                                         // x3C | 111100
    alloc('_empty3D');                                                         // x3D | 111101
    alloc('_empty3E');                                                         // x3E | 111110
    alloc('_empty3F');                                                         // x3F | 111111

    Object.freeze(ADDRESS);

    // console.log(ADDRESS);

    // =========================================================================================================
    // CODE
    // =========================================================================================================

                                                                    // #000 |       nop
                                                                    // #001 |       if (x00['TRUE']) goto init

    // type: GOTO | called: 1x
    function pixelSet() {
        _.ramRow = _.y;                                             // #002 | pxSt: x08 = x12
        _.aluA = _.a;                                               // #003 |       x01 = x10
        _.aluB = _.ram;                                             // #004 |       x02 = x09
        _.ram = _.alu['|'];                                         // #005 |       x09 = x00['|']
    }                                                               // #006 |       if (x00['TRUE']) goto e2

    // type: GOTO | called: 1x
    function pixelClear() {
        _.aluA = _.a;                                               // #007 | pxCl: x01 = x10
        _.a = _.alu['~'];                                           // #008 |       x10 = x00['~']
        _.ramRow = _.y;                                             // #009 |       x08 = x12
        _.aluA = _.a;                                               // #010 |       x01 = x10
        _.aluB = _.ram;                                             // #011 |       x02 = x09
        _.ram = _.alu['&'];                                         // #012 |       x09 = x00['&']
    }                                                               // #013 |       if (x00['TRUE']) goto f2

    // type: GOTO | called: 1x
    function pixelRead() {
        _.aluA = _.x;                                               // #014 | pxRd: x01 = x13
        _.aluB = _.imm = DEFINE.SIZE_X;                             // #015 |       x02 = x04 = 0x08
        if (_.alu['<']) {                                           // #016 |       if (!x00['<']) goto a1
            _.aluA = _.y;                                           // #017 |       x01 = x12
            _.aluB = _.imm = DEFINE.SIZE_Y;                         // #018 |       x02 = x04 = 0x10
            if (_.alu['<']) {                                       // #019 |       if (!x00['<']) goto a1
                _.ramRow = _.y;                                     // #020 |       x08 = x12
                _.aluA = _.a;                                       // #021 |       x01 = x10
                _.aluB = _.ram;                                     // #022 |       x02 = x09
                _.a = _.alu['&'];                                   // #023 |       x10 = x00['&']
                return;                                             // #024 |       if (x00['TRUE']) goto a2
            }                                                       //      |
        }                                                           //      |
        _.a = _.imm = 1;                                            // #025 | a1:   x10 = x04 = 0x01
    }                                                               // #026 | a2:   if (x00['TRUE']) goto g2

    // type: CALL/RET | called: 2x
    function displayClearTop() {
        while (_.y) {                                               // #027 | dCTp: if (!x12) goto b1
            _.aluA = _.y;                                           // #028 |       x01 = x12
            _.aluB = _.imm = 1;                                     // #029 |       x02 = x04 = 0x01
            _.y = _.alu['-'];                                       // #030 |       x12 = x00['-']
            _.ramRow = _.y;                                         // #031 |       x08 = x12
            _.ram = _.imm = DEFINE.ROW_EMPTY;                       // #032 |       x09 = x04 = 0x00
        }                                                           // #033 |       if (x00['TRUE']) goto dCTp
    }                                                               // #034 | b1:   if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function updateAutoDownDelay() {
        _.aluA = _.imm = DEFINE.AUTO_DOWN_DELAY_CLAMP;              // #035 | uADD: x01 = x04 = 0x06
        _.aluB = _.autoDownDelay;                                   // #036 |       x02 = x2D
        if (_.alu['<']) {                                           // #037 |       if (!x00['<']) goto c1
            _.aluA = _.autoDownDelay;                               // #038 |       x01 = x2D
            _.aluB = _.imm = DEFINE.AUTO_DOWN_DELAY_STEP;           // #039 |       x02 = x04 = 0x01
            _.autoDownDelay = _.alu['-'];                           // #040 |       x2D = x00['-']
        } else {                                                    // #041 |       if (x00['TRUE']) goto c2
            _.autoDownDelay = _.imm = DEFINE.AUTO_DOWN_DELAY_MIN;   // #042 | c1:   x2D = x04 = 0x05
        }                                                           //      |
    }                                                               // #043 | c2:   if (x00['TRUE']) goto d2

    // type: GOTO | called: 1x
    function displayFullRowsClear() {
        _.i = _.imm = DEFINE.SIZE_Y;                                // #044 | dRCl: x11 = x04 = 0x10
        _.y = _.imm = DEFINE.SIZE_Y;                                // #045 |       x12 = x04 = 0x10
        do {                                                        //      |
            _.aluA = _.i;                                           // #046 | d1:   x01 = x11
            _.aluB = _.imm = 1;                                     // #047 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #048 |       x11 = x00['-']
            _.ramRow = _.i;                                         // #049 |       x08 = x11
            _.a = _.ram;                                            // #050 |       x10 = x09
            _.aluA = _.a;                                           // #051 |       x01 = x10
            _.aluB = _.imm = DEFINE.ROW_FULL;                       // #052 |       x02 = x04 = 0xFF
            if (_.alu['==']) {                                      // #053 |       if (x00['==']) goto uADD
                updateAutoDownDelay();                              //      |
            } else {                                                //      |
                _.aluA = _.y;                                       // #054 |       x01 = x12
                _.aluB = _.imm = 1;                                 // #055 |       x02 = x04 = 0x01
                _.y = _.alu['-'];                                   // #056 |       x12 = x00['-']
                _.ramRow = _.y;                                     // #057 |       x08 = x12
                _.ram = _.a;                                        // #058 |       x09 = x10
            }                                                       //      |
        } while (_.i);                                              // #059 | d2:   if (x11) goto d1
        displayClearTop();                                          // #060 |       if (x00['TRUE']) call dCTp
    }                                                               // #061 |       if (x00['TRUE']) goto u1

    // type: GOTO | called: 1x
    function displayClear() {
        _.y = _.imm = DEFINE.SIZE_Y;                                // #062 | dClr: x12 = x04 = 0x10
        displayClearTop();                                          // #063 |       if (x00['TRUE']) call dCTp
    }                                                               // #064 |       if (x00['TRUE']) goto j1

    // type: CALL/RET | called: 3x
    function bPixelPrepare() {
        _.aluA = _.bS;                                              // #065 | bPxP: x01 = x23
        _.aluB = _.i;                                               // #066 |       x02 = x11
        _.romRow = _.alu['+'];                                      // #067 |       x05 = x00['+']
        _.romCol = _.bR;                                            // #068 |       x06 = x22
        _.a = _.rom;                                                // #069 |       x10 = x07
        _.aluA = _.a;                                               // #070 |       x01 = x10
        _.aluB = _.imm = 2;                                         // #071 |       x02 = x04 = 0x02
        _.x = _.alu['>>'];                                          // #072 |       x13 = x00['>>']
        _.aluA = _.a;                                               // #073 |       x01 = x10
        _.aluB = _.imm = 0x3;                                       // #074 |       x02 = x04 = 0x03
        _.y = _.alu['&'];                                           // #075 |       x12 = x00['&']
        _.aluA = _.bX;                                              // #076 |       x01 = x20
        _.aluB = _.x;                                               // #077 |       x02 = x13
        _.x = _.alu['+'];                                           // #078 |       x13 = x00['+']
        _.aluA = _.bY;                                              // #079 |       x01 = x21
        _.aluB = _.y;                                               // #080 |       x02 = x12
        _.y = _.alu['+'];                                           // #081 |       x12 = x00['+']
        _.aluA = _.imm = DEFINE.SIZE_X_M1;                          // #082 |       x01 = x04 = 0x07
        _.aluB = _.x;                                               // #083 |       x02 = x13
        _.a = _.alu['-'];                                           // #084 |       x10 = x00['-']
        _.aluA = _.imm = 1;                                         // #085 |       x01 = x04 = 0x01
        _.aluB = _.a;                                               // #086 |       x02 = x10
        _.a = _.alu['<<'];                                          // #087 |       x10 = x00['<<']
    }                                                               // #088 |       if (x00['TRUE']) ret

    // type: CALL/RET | called: 3x
    function bDraw() {
        _.i = _.imm = 4;                                            // #089 | bDrw: x11 = x04 = 0x04
        do {                                                        //      |
            _.aluA = _.i;                                           // #090 | e1:   x01 = x11
            _.aluB = _.imm = 1;                                     // #091 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #092 |       x11 = x00['-']
            bPixelPrepare();                                        // #093 |       if (x00['TRUE']) call bPxP
            pixelSet();                                             // #094 |       if (x00['TRUE']) goto pxSt
        } while (_.i);                                              // #095 | e2:   if (x11) goto e1
    }                                                               // #096 |       if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function bErase() {
        _.i = _.imm = 4;                                            // #097 | bErs: x11 = x04 = 0x04
        do {                                                        //      |
            _.aluA = _.i;                                           // #098 | f1:   x01 = x11
            _.aluB = _.imm = 1;                                     // #099 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #100 |       x11 = x00['-']
            bPixelPrepare();                                        // #101 |       if (x00['TRUE']) call bPxP
            pixelClear();                                           // #102 |       if (x00['TRUE']) goto pxCl
        } while (_.i);                                              // #103 | f2:   if (x11) goto f1
    }                                                               // #104 |       if (x00['TRUE']) goto t3

    // type: CALL/RET | called: 10x
    function bIsColliding() {
        _.i = _.imm = 4;                                            // #105 | bCol: x11 = x04 = 0x04
        do {                                                        //      |
            _.aluA = _.i;                                           // #106 | g1:   x01 = x11
            _.aluB = _.imm = 1;                                     // #107 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #108 |       x11 = x00['-']
            bPixelPrepare();                                        // #109 |       if (x00['TRUE']) call bPxP
            pixelRead();                                            // #110 |       if (x00['TRUE']) goto pxRd
            if (_.a) return;                                        // #111 | g2:   if (x10) ret
        } while (_.i);                                              // #112 |       if (x11) goto g1
    }                                                               // #113 |       if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function bWallKick() {
        _.aluA = _.bX;                                              // #114 | bWKk: x01 = x20
        _.aluB = _.imm = 1;                                         // #115 |       x02 = x04 = 0x01
        _.bX = _.alu['-'];                                          // #116 |       x20 = x00['-']
        bIsColliding();                                             // #117 |       if (x00['TRUE']) call bCol
        if (!_.a) return;                                           // #118 |       if (!x10) goto h2
        _.aluA = _.bX;                                              // #119 |       x01 = x20
        _.aluB = _.imm = 1;                                         // #120 |       x02 = x04 = 0x01
        _.bX = _.alu['+'];                                          // #121 |       x20 = x00['+']
        _.aluA = _.bX;                                              // #122 |       x01 = x20
        _.aluB = _.imm = 1;                                         // #123 |       x02 = x04 = 0x01
        _.bX = _.alu['+'];                                          // #124 |       x20 = x00['+']
        bIsColliding();                                             // #125 |       if (x00['TRUE']) call bCol
        if (!_.a) return;                                           // #126 |       if (!x10) goto h2
        _.aluA = _.bX;                                              // #127 |       x01 = x20
        _.aluB = _.imm = 1;                                         // #128 |       x02 = x04 = 0x01
        _.bX = _.alu['-'];                                          // #129 |       x20 = x00['-']
        _.aluA = _.bS;                                              // #130 |       x01 = x23
        _.aluB = _.imm = DEFINE.B_SHAPE_I;                          // #131 |       x02 = x04 = 0x00
        if (!_.alu['==']) return;                                   // #132 |       if (!x00['==']) goto h2
        _.aluA = _.bR;                                              // #133 |       x01 = x22
        _.aluB = _.imm = DEFINE.B_ROTATION_NORTH;                   // #134 |       x02 = x04 = 0x00
        if (_.alu['==']) {                                          // #135 |       if (!x00['==']) goto h1
            _.aluA = _.bX;                                          // #136 |       x01 = x20
            _.aluB = _.imm = 2;                                     // #137 |       x02 = x04 = 0x02
            _.bX = _.alu['-'];                                      // #138 |       x20 = x00['-']
            bIsColliding();                                         // #139 |       if (x00['TRUE']) call bCol
            if (!_.a) return;                                       // #140 |       if (!x10) goto h2
            _.aluA = _.bX;                                          // #141 |       x01 = x20
            _.aluB = _.imm = 2;                                     // #142 |       x02 = x04 = 0x02
            _.bX = _.alu['+'];                                      // #143 |       x20 = x00['+']
        } else {                                                    // #144 |       if (x00['TRUE']) goto h2
            _.aluA = _.bR;                                          // #145 | h1:   x01 = x22
            _.aluB = _.imm = DEFINE.B_ROTATION_SOUTH;               // #146 |       x02 = x04 = 0x02
            if (_.alu['==']) {                                      // #147 |       if (!x00['==']) goto h2
                _.aluA = _.bX;                                      // #148 |       x01 = x20
                _.aluB = _.imm = 2;                                 // #149 |       x02 = x04 = 0x02
                _.bX = _.alu['+'];                                  // #150 |       x20 = x00['+']
                bIsColliding();                                     // #151 |       if (x00['TRUE']) call bCol
                if (!_.a) return;                                   // #152 |       if (!x10) goto h2
                _.aluA = _.bX;                                      // #153 |       x01 = x20
                _.aluB = _.imm = 2;                                 // #154 |       x02 = x04 = 0x02
                _.bX = _.alu['-'];                                  // #155 |       x20 = x00['-']
            }                                                       //      |
        }                                                           //      |
    }                                                               // #156 | h2:   if (x00['TRUE']) goto m1

    // type: CALL/RET | called: 2x
    function bNew() {
        _.bX = _.imm = DEFINE.B_NEW_X;                              // #157 | bNew: x20 = x04 = 0x02
        _.bY = _.imm = DEFINE.B_NEW_Y;                              // #158 |       x21 = x04 = 0x00
        _.bR = _.imm = DEFINE.B_NEW_R;                              // #159 |       x22 = x04 = 0x00
        _.bS = _.bRandomShape;                                      // #160 |       x23 = x24
        _.timerAutoDown = _.autoDownDelay;                          // #161 |       x2B = x2D
        _.timerLock = _.imm = DEFINE.LOCK_DELAY;                    // #162 |       x2C = x04 = 0x1E
        _.lockMoves = _.imm = DEFINE.LOCK_MOVES_MAX;                // #163 |       x2E = x04 = 0x0F
    }                                                               // #164 |       if (x00['TRUE']) ret

    // type: CALL/RET | called: 2x
    function updateFlagGrounded() {
        _.aluA = _.bY;                                              // #165 | uFGr: x01 = x21
        _.aluB = _.imm = 1;                                         // #166 |       x02 = x04 = 0x01
        _.bY = _.alu['+'];                                          // #167 |       x21 = x00['+']
        bIsColliding();                                             // #168 |       if (x00['TRUE']) call bCol
        _.aluA = _.bY;                                              // #169 |       x01 = x21
        _.aluB = _.imm = 1;                                         // #170 |       x02 = x04 = 0x01
        _.bY = _.alu['-'];                                          // #171 |       x21 = x00['-']
        _.flagGrounded = _.a;                                       // #172 |       x31 = x10
    }                                                               // #173 |       if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function updateLockDelay() {
        _.aluA = _.timerLock;                                       // #174 | uLDl: x01 = x2C
        _.aluB = _.imm = DEFINE.LOCK_DELAY;                         // #175 |       x02 = x04 = 0x1E
        if (_.alu['<']) {                                           // #176 |       if (!x00['<']) goto i1
            if (_.lockMoves) {                                      // #177 |       if (!x2E) goto i1
                _.timerLock = _.imm = DEFINE.LOCK_DELAY;            // #178 |       x2C = x04 = 0x1E
                _.aluA = _.lockMoves;                               // #179 |       x01 = x2E
                _.aluB = _.imm = 1;                                 // #180 |       x02 = x04 = 0x01
                _.lockMoves = _.alu['-'];                           // #181 |       x2E = x00['-']
            }                                                       //      |
        }                                                           //      |
    }                                                               // #182 | i1:   if (x00['TRUE']) goto t5

    // type: CALL/RET | called: 2x
    function actionNewGame() {
        displayClear();                                             // #183 | aNGm: if (x00['TRUE']) goto dClr
        _.autoDownDelay = _.imm = DEFINE.AUTO_DOWN_DELAY_MAX;       // #184 | j1:   x2D = x04 = 0x3C
        bNew();                                                     // #185 |       if (x00['TRUE']) call bNew
        bDraw();                                                    // #186 |       if (x00['TRUE']) call bDrw
        _.flagGrounded = _.imm = 0;                                 // #187 |       x31 = x04 = 0x00
        _.flagRunning = _.imm = 1;                                  // #188 |       x30 = x04 = 0x01
    }                                                               // #189 |       if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function actionLeft() {
        _.aluA = _.bX;                                              // #190 | aLft: x01 = x20
        _.aluB = _.imm = 1;                                         // #191 |       x02 = x04 = 0x01
        _.bX = _.alu['-'];                                          // #192 |       x20 = x00['-']
        bIsColliding();                                             // #193 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #194 |       if (!x10) goto k1
            _.aluA = _.bX;                                          // #195 |       x01 = x20
            _.aluB = _.imm = 1;                                     // #196 |       x02 = x04 = 0x01
            _.bX = _.alu['+'];                                      // #197 |       x20 = x00['+']
        }                                                           //      |
    }                                                               // #198 | k1:   if (x00['TRUE']) goto t4

    // type: GOTO | called: 1x
    function actionRight() {
        _.aluA = _.bX;                                              // #199 | aRgt: x01 = x20
        _.aluB = _.imm = 1;                                         // #200 |       x02 = x04 = 0x01
        _.bX = _.alu['+'];                                          // #201 |       x20 = x00['+']
        bIsColliding();                                             // #202 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #203 |       if (!x10) goto l1
            _.aluA = _.bX;                                          // #204 |       x01 = x20
            _.aluB = _.imm = 1;                                     // #205 |       x02 = x04 = 0x01
            _.bX = _.alu['-'];                                      // #206 |       x20 = x00['-']
        }                                                           //      |
    }                                                               // #207 | l1:   if (x00['TRUE']) goto t4

    // type: GOTO | called: 1x
    function actionRotate() {
        _.aluA = _.bR;                                              // #208 | aRot: x01 = x22
        _.aluB = _.imm = 1;                                         // #209 |       x02 = x04 = 0x01
        _.bR = _.alu['+'];                                          // #210 |       x22 = x00['+']
        _.aluA = _.bR;                                              // #211 |       x01 = x22
        _.aluB = _.imm = 0x3;                                       // #212 |       x02 = x04 = 0x03
        _.bR = _.alu['&'];                                          // #213 |       x22 = x00['&']
        bIsColliding();                                             // #214 |       if (x00['TRUE']) call bCol
        if (_.a) bWallKick();                                       // #215 |       if (x10) goto bWKk
        if (_.a) {                                                  // #216 | m1:   if (!x10) goto m2
            _.aluA = _.bR;                                          // #217 |       x01 = x22
            _.aluB = _.imm = 1;                                     // #218 |       x02 = x04 = 0x01
            _.bR = _.alu['-'];                                      // #219 |       x22 = x00['-']
            _.aluA = _.bR;                                          // #220 |       x01 = x22
            _.aluB = _.imm = 0x3;                                   // #221 |       x02 = x04 = 0x03
            _.bR = _.alu['&'];                                      // #222 |       x22 = x00['&']
        }                                                           //      |
    }                                                               // #223 | m2:   if (x00['TRUE']) goto t4

    // type: GOTO | called: 1x
    function actionDown() {
        _.aluA = _.bY;                                              // #224 | aDwn: x01 = x21
        _.aluB = _.imm = 1;                                         // #225 |       x02 = x04 = 0x01
        _.bY = _.alu['+'];                                          // #226 |       x21 = x00['+']
        bIsColliding();                                             // #227 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #228 |       if (!x10) goto n1
            _.aluA = _.bY;                                          // #229 |       x01 = x21
            _.aluB = _.imm = 1;                                     // #230 |       x02 = x04 = 0x01
            _.bY = _.alu['-'];                                      // #231 |       x21 = x00['-']
        } else {                                                    // #232 |       if (x00['TRUE']) goto n2
            _.timerLock = _.imm = DEFINE.LOCK_DELAY;                // #233 | n1:   x2C = x04 = 0x1E
            _.lockMoves = _.imm = DEFINE.LOCK_MOVES_MAX;            // #234 |       x2E = x04 = 0x0F
        }                                                           //      |
    }                                                               // #235 | n2:   if (x00['TRUE']) goto t6

    // type: GOTO | called: 1x
    function updateKeyRaw() {
        _.keyRaw = _.imm = 0;                                       // #236 | uKRw: x26 = x04 = 0x00
        _.aluA = _.keypad;                                          // #237 |       x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_LEFT;                           // #238 |       x02 = x04 = 0x02
        if (_.alu['&']) {                                           // #239 |       if (!x00['&']) goto o1
            _.keyRaw = _.imm = DEFINE.KEY_LEFT;                     // #240 |       x26 = x04 = 0x02
        }                                                           //      |
        _.aluA = _.keypad;                                          // #241 | o1:   x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_RIGHT;                          // #242 |       x02 = x04 = 0x04
        if (_.alu['&']) {                                           // #243 |       if (!x00['&']) goto o2
            _.keyRaw = _.imm = DEFINE.KEY_RIGHT;                    // #244 |       x26 = x04 = 0x04
        }                                                           //      |
        _.aluA = _.keypad;                                          // #245 | o2:   x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_ROTATE;                         // #246 |       x02 = x04 = 0x08
        if (_.alu['&']) {                                           // #247 |       if (!x00['&']) goto o3
            _.keyRaw = _.imm = DEFINE.KEY_ROTATE;                   // #248 |       x26 = x04 = 0x08
        }                                                           //      |
        _.aluA = _.keypad;                                          // #249 | o3:   x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_NEW_GAME;                       // #250 |       x02 = x04 = 0x10
        if (_.alu['&']) {                                           // #251 |       if (!x00['&']) goto o4
            _.keyRaw = _.imm = DEFINE.KEY_NEW_GAME;                 // #252 |       x26 = x04 = 0x10
        }                                                           //      |
    }                                                               // #253 | o4:   if (x00['TRUE']) goto q1

    // type: CALL/RET | called: 2x
    function updateTimerKey() {
        _.timerKey = _.imm = DEFINE.REPEAT_DEFAULT;                 // #254 | uTKy: x29 = x04 = 0x1E
        _.aluA = _.key;                                             // #255 |       x01 = x25
        _.aluB = _.imm = DEFINE.KEY_LEFT;                           // #256 |       x02 = x04 = 0x02
        if (!_.alu['==']) {                                         // #257 |       if (x00['==']) goto p1
            _.aluA = _.key;                                         // #258 |       x01 = x25
            _.aluB = _.imm = DEFINE.KEY_RIGHT;                      // #259 |       x02 = x04 = 0x04
            if (!_.alu['==']) return;                               // #260 |       if (!x00['==']) goto p2
        }                                                           //      |
        _.timerKey = _.x;                                           // #261 | p1:   x29 = x13
    }                                                               // #262 | p2:   if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function processKeypad() {
        _.a = _.keyRaw;                                             // #263 | pKpd: x10 = x26
        updateKeyRaw();                                             // #264 |       if (x00['TRUE']) goto uKRw
        _.aluA = _.a;                                               // #265 | q1:   x01 = x10
        _.aluB = _.keyRaw;                                          // #266 |       x02 = x26
        if (_.alu['==']) {                                          // #267 |       if (!x00['==']) goto q2
            _.key = _.imm = 0;                                      // #268 |       x25 = x04 = 0x00
            if (_.keyRaw) {                                         // #269 |       if (!x26) goto q3
                if (!_.timerKey) {                                  // #270 |       if (x29) goto q3
                    _.key = _.keyRaw;                               // #271 |       x25 = x26
                    _.x = _.imm = DEFINE.REPEAT_RATE_LR;            // #272 |       x13 = x04 = 0x03
                    updateTimerKey();                               // #273 |       if (x00['TRUE']) call uTKy
                }                                                   //      |
            }                                                       //      |
        } else {                                                    // #274 |       if (x00['TRUE']) goto q3
            _.key = _.keyRaw;                                       // #275 | q2:   x25 = x26
            _.x = _.imm = DEFINE.REPEAT_DELAY_LR;                   // #276 |       x13 = x04 = 0x0A
            updateTimerKey();                                       // #277 |       if (x00['TRUE']) call uTKy
        }                                                           //      |
        if (_.timerKey) {                                           // #278 | q3:   if (!x29) goto q4
            _.aluA = _.timerKey;                                    // #279 |       x01 = x29
            _.aluB = _.imm = 1;                                     // #280 |       x02 = x04 = 0x01
            _.timerKey = _.alu['-'];                                // #281 |       x29 = x00['-']
        }                                                           //      |
    }                                                               // #282 | q4:   if (x00['TRUE']) goto w2

    // type: GOTO | called: 1x
    function processKeypadDown() {
        _.a = _.keyDownRaw;                                         // #283 | pKDn: x10 = x28
        _.aluA = _.keypad;                                          // #284 |       x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_DOWN;                           // #285 |       x02 = x04 = 0x01
        _.keyDownRaw = _.alu['&'];                                  // #286 |       x28 = x00['&']
        _.aluA = _.a;                                               // #287 |       x01 = x10
        _.aluB = _.keyDownRaw;                                      // #288 |       x02 = x28
        if (_.alu['==']) {                                          // #289 |       if (!x00['==']) goto r1
            _.keyDown = _.imm = 0;                                  // #290 |       x27 = x04 = 0x00
            if (_.keyDownRaw) {                                     // #291 |       if (!x28) goto r2
                if (!_.timerKeyDown) {                              // #292 |       if (x2A) goto r2
                    _.keyDown = _.imm = 1;                          // #293 |       x27 = x04 = 0x01
                    _.timerKeyDown = _.imm = DEFINE.REPEAT_RATE_DOWN;  // #294 |    x2A = x04 = 0x02
                }                                                   //      |
            }                                                       //      |
        } else {                                                    // #295 |       if (x00['TRUE']) goto r2
            _.keyDown = _.keyDownRaw;                               // #296 | r1:   x27 = x28
            _.timerKeyDown = _.imm = DEFINE.REPEAT_DELAY_DOWN;      // #297 |       x2A = x04 = 0x05
        }                                                           //      |
        if (_.timerKeyDown) {                                       // #298 | r2:   if (!x2A) goto r3
            _.aluA = _.timerKeyDown;                                // #299 |       x01 = x2A
            _.aluB = _.imm = 1;                                     // #300 |       x02 = x04 = 0x01
            _.timerKeyDown = _.alu['-'];                            // #301 |       x2A = x00['-']
        }                                                           //      |
    }                                                               // #302 | r3:   if (x00['TRUE']) goto w3

    // type: GOTO | called: 1x
    function processAutoDown() {
        if (!_.flagRunning) return;                                 // #303 | pADn: if (!x30) goto s3
        if (_.keyDown) {                                            // #304 |       if (!x27) goto s1
            _.timerAutoDown = _.autoDownDelay;                      // #305 |       x2B = x2D
        } else {                                                    // #306 |       if (x00['TRUE']) goto s2
            if (!_.timerAutoDown) {                                 // #307 | s1:   if (x2B) goto s2
                _.keyDown = _.imm = 1;                              // #308 |       x27 = x04 = 0x01
                _.timerAutoDown = _.autoDownDelay;                  // #309 |       x2B = x2D
            }                                                       //      |
        }                                                           //      |
        if (_.timerAutoDown) {                                      // #310 | s2:   if (!x2B) goto s3
            _.aluA = _.timerAutoDown;                               // #311 |       x01 = x2B
            _.aluB = _.imm = 1;                                     // #312 |       x02 = x04 = 0x01
            _.timerAutoDown = _.alu['-'];                           // #313 |       x2B = x00['-']
        }                                                           //      |
    }                                                               // #314 | s3:   if (x00['TRUE']) goto w4

    // type: GOTO | called: 1x
    function processActions() {
        if (!_.key) {                                               // #315 | pAct: if (x25) goto t1
            if (!_.keyDown) return;                                 // #316 |       if (!x27) goto t7
        }                                                           //      |
        _.aluA = _.key;                                             // #317 | t1:   x01 = x25
        _.aluB = _.imm = DEFINE.KEY_NEW_GAME;                       // #318 |       x02 = x04 = 0x10
        if (_.alu['==']) {                                          // #319 |       if (!x00['==']) goto t2
            actionNewGame();                                        // #320 |       if (x00['TRUE']) call aNGm
            return;                                                 // #321 |       if (x00['TRUE']) goto t7
        }                                                           //      |
        if (!_.flagRunning) return;                                 // #322 | t2:   if (!x30) goto t7
        bErase();                                                   // #323 |       if (x00['TRUE']) goto bErs
        if (_.key) {                                                // #324 | t3:   if (!x25) goto t5
            _.aluA = _.key;                                         // #325 |       x01 = x25
            _.aluB = _.imm = DEFINE.KEY_LEFT;                       // #326 |       x02 = x04 = 0x02
            if (_.alu['==']) {                                      // #327 |       if (x00['==']) goto aLft
                actionLeft();                                       //      |
            } else {                                                //      |
                _.aluA = _.key;                                     // #328 |       x01 = x25
                _.aluB = _.imm = DEFINE.KEY_RIGHT;                  // #329 |       x02 = x04 = 0x04
                if (_.alu['==']) {                                  // #330 |       if (x00['==']) goto aRgt
                    actionRight();                                  //      |
                } else {                                            //      |
                    actionRotate();                                 // #331 |       if (x00['TRUE']) goto aRot
                }                                                   //      |
            }                                                       //      |
            if (!_.a) updateLockDelay();                            // #332 | t4:   if (!x10) goto uLDl
        }                                                           //      |
        if (_.keyDown) actionDown();                                // #333 | t5:   if (x27) goto aDwn
        updateFlagGrounded();                                       // #334 | t6:   if (x00['TRUE']) call uFGr
        bDraw();                                                    // #335 |       if (x00['TRUE']) call bDrw
    }                                                               // #336 | t7:   if (x00['TRUE']) goto w5

    // type: GOTO | called: 1x
    function processLock() {
        if (!_.flagRunning) return;                                 // #337 | pLck: if (!x30) goto u4
        if (!_.flagGrounded) return;                                // #338 |       if (!x31) goto u4
        if (_.timerLock) {                                          // #339 |       if (!x2C) goto dRCl
            _.aluA = _.timerLock;                                   // #340 |       x01 = x2C
            _.aluB = _.imm = 1;                                     // #341 |       x02 = x04 = 0x01
            _.timerLock = _.alu['-'];                               // #342 |       x2C = x00['-']
            return;                                                 // #343 |       if (x00['TRUE']) goto u4
        }                                                           //      |
        displayFullRowsClear();                                     //      |
        bNew();                                                     // #344 | u1:   if (x00['TRUE']) call bNew
        bIsColliding();                                             // #345 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #346 |       if (!x10) goto u2
            _.flagRunning = _.imm = 0;                              // #347 |       x30 = x04 = 0x00
        } else {                                                    // #348 |       if (x00['TRUE']) goto u3
            updateFlagGrounded();                                   // #349 | u2:   if (x00['TRUE']) call uFGr
        }                                                           //      |
        bDraw();                                                    // #350 | u3:   if (x00['TRUE']) call bDrw
    }                                                               // #351 | u4:   if (x00['TRUE']) goto w6

    // type: GOTO | called: 1x
    function processRandomizer() {
        _.aluA = _.bRandomShape;                                    // #352 | pRnd: x01 = x24
        _.aluB = _.imm = DEFINE.B_SHAPES_STRIDE;                    // #353 |       x02 = x04 = 0x04
        _.bRandomShape = _.alu['+'];                                // #354 |       x24 = x00['+']
        _.aluA = _.bRandomShape;                                    // #355 |       x01 = x24
        _.aluB = _.imm = DEFINE.B_SHAPES_SCALED;                    // #356 |       x02 = x04 = 0x1C
        if (_.alu['==']) {                                          // #357 |       if (!x00['==']) goto v1
            _.bRandomShape = _.imm = 0;                             // #358 |       x24 = x04 = 0x00
        }                                                           //      |
    }                                                               // #359 | v1:   if (x00['TRUE']) goto w1

    // type: ENTRY
    function init() {
        _.bRandomShape = _.imm = DEFINE.B_RANDOM_SHAPE_INIT;        // #360 | init: x24 = x04 = 0x00
        _.keyRaw = _.imm = 0;                                       // #361 |       x26 = x04 = 0x00
        _.keyDownRaw = _.imm = 0;                                   // #362 |       x28 = x04 = 0x00
        _.timerKey = _.imm = 0;                                     // #363 |       x29 = x04 = 0x00
        _.timerKeyDown = _.imm = 0;                                 // #364 |       x2A = x04 = 0x00
        actionNewGame();                                            // #365 |       if (x00['TRUE']) call aNGm
        _.tickLast = _.tick;                                        // #366 |       x2F = x0B
    }                                                               // #367 |       if (x00['TRUE']) goto loop

    // type: ENTRY
    function loop() {
        processRandomizer();                                        // #368 | loop: if (x00['TRUE']) goto pRnd
        while (true) {                                              //      |
            _.aluA = _.tick;                                        // #369 | w1:   x01 = x0B
            _.aluB = _.tickLast;                                    // #370 |       x02 = x2F
            if (_.alu['==']) break;                                 // #371 |       if (x00['==']) goto w7
            processKeypad();                                        // #372 |       if (x00['TRUE']) goto pKpd
            processKeypadDown();                                    // #373 | w2:   if (x00['TRUE']) goto pKDn
            processAutoDown();                                      // #374 | w3:   if (x00['TRUE']) goto pADn
            processActions();                                       // #375 | w4:   if (x00['TRUE']) goto pAct
            processLock();                                          // #376 | w5:   if (x00['TRUE']) goto pLck
            _.aluA = _.tickLast;                                    // #377 | w6:   x01 = x2F
            _.aluB = _.imm = 1;                                     // #378 |       x02 = x04 = 0x01
            _.tickLast = _.alu['+'];                                // #379 |       x2F = x00['+']
        }                                                           // #380 |       if (x00['TRUE']) goto w1
    }                                                               // #381 | w7:   if (x00['TRUE']) goto loop

                                                                    // #382 |       nop
                                                                    // #383 |       nop
                                                                    // #384 |       nop
                                                                    // #385 |       nop
                                                                    // #386 |       nop
                                                                    // #387 |       nop
                                                                    // #388 |       nop
                                                                    // #389 |       nop
                                                                    // #390 |       nop
                                                                    // #391 |       nop
                                                                    // #392 |       nop
                                                                    // #393 |       nop
                                                                    // #394 |       nop
                                                                    // #395 |       nop
                                                                    // #396 |       nop
                                                                    // #397 |       nop
                                                                    // #398 |       nop
                                                                    // #399 |       nop
                                                                    // #400 |       nop
                                                                    // #401 |       nop
                                                                    // #402 |       nop
                                                                    // #403 |       nop
                                                                    // #404 |       nop
                                                                    // #405 |       nop
                                                                    // #406 |       nop
                                                                    // #407 |       nop
                                                                    // #408 |       nop
                                                                    // #409 |       nop
                                                                    // #410 |       nop
                                                                    // #411 |       nop
                                                                    // #412 |       nop
                                                                    // #413 |       nop
                                                                    // #414 |       nop
                                                                    // #415 |       nop
                                                                    // #416 |       nop
                                                                    // #417 |       nop
                                                                    // #418 |       nop
                                                                    // #419 |       nop
                                                                    // #420 |       nop
                                                                    // #421 |       nop
                                                                    // #422 |       nop
                                                                    // #423 |       nop
                                                                    // #424 |       nop
                                                                    // #425 |       nop
                                                                    // #426 |       nop
                                                                    // #427 |       nop
                                                                    // #428 |       nop
                                                                    // #429 |       nop
                                                                    // #430 |       nop
                                                                    // #431 |       nop
                                                                    // #432 |       nop
                                                                    // #433 |       nop
                                                                    // #434 |       nop
                                                                    // #435 |       nop
                                                                    // #436 |       nop
                                                                    // #437 |       nop
                                                                    // #438 |       nop
                                                                    // #439 |       nop
                                                                    // #440 |       nop
                                                                    // #441 |       nop
                                                                    // #442 |       nop
                                                                    // #443 |       nop
                                                                    // #444 |       nop
                                                                    // #445 |       nop
                                                                    // #446 |       nop
                                                                    // #447 |       nop
                                                                    // #448 |       nop
                                                                    // #449 |       nop
                                                                    // #450 |       nop
                                                                    // #451 |       nop
                                                                    // #452 |       nop
                                                                    // #453 |       nop
                                                                    // #454 |       nop
                                                                    // #455 |       nop
                                                                    // #456 |       nop
                                                                    // #457 |       nop
                                                                    // #458 |       nop
                                                                    // #459 |       nop
                                                                    // #460 |       nop
                                                                    // #461 |       nop
                                                                    // #462 |       nop
                                                                    // #463 |       nop
                                                                    // #464 |       nop
                                                                    // #465 |       nop
                                                                    // #466 |       nop
                                                                    // #467 |       nop
                                                                    // #468 |       nop
                                                                    // #469 |       nop
                                                                    // #470 |       nop
                                                                    // #471 |       nop
                                                                    // #472 |       nop
                                                                    // #473 |       nop
                                                                    // #474 |       nop
                                                                    // #475 |       nop
                                                                    // #476 |       nop
                                                                    // #477 |       nop
                                                                    // #478 |       nop
                                                                    // #479 |       nop
                                                                    // #480 |       nop
                                                                    // #481 |       nop
                                                                    // #482 |       nop
                                                                    // #483 |       nop
                                                                    // #484 |       nop
                                                                    // #485 |       nop
                                                                    // #486 |       nop
                                                                    // #487 |       nop
                                                                    // #488 |       nop
                                                                    // #489 |       nop
                                                                    // #490 |       nop
                                                                    // #491 |       nop
                                                                    // #492 |       nop
                                                                    // #493 |       nop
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

    DISPLAY.length = DEFINE.SIZE_Y;
    for (let row = 0; row < DEFINE.SIZE_Y; row++) {
        DISPLAY[row] = randomWord();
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
            getKeypad: () => _.keypad,
            setKeypad: (value) => {
                _.keypad = maskWord('keypad', value);
            },
            getDisplay: (row) => {
                if (!Number.isInteger(row) || row < 0 || row >= DEFINE.SIZE_Y) {
                    throw new RangeError(`row (${row}) must be an integer between 0 and ${DEFINE.SIZE_Y - 1}`);
                }

                return DISPLAY[row];
            },
        },
        entry: {
            init: (value) => {
                _.tick = maskWord('tick', value);
                init();
            },
            loop: (value) => {
                _.tick = maskWord('tick', value);
                loop();
            },
        },
    };
}
