// =============================================================================================================
//
//                  ____      _     ____   _____    ____   _       ___    ____  _  __  ____
//                 | __ )    / \   |  _ \ | ____|  | __ ) | |     / _ \  / ___|| |/ / / ___|
//                 |  _ \   / _ \  | |_) ||  _|    |  _ \ | |    | | | || |    | ' /  \___ \
//                 | |_) | / ___ \ |  _ < | |___   | |_) || |___ | |_| || |___ | . \   ___) |
//                 |____/ /_/   \_\|_| \_\|_____|  |____/ |_____| \___/  \____||_|\_\ |____/
//
//                                         Bare Blocks Game (256-low)
//
//                                https://github.com/robertrypula/bare-blocks
//                                       (c) Robert Rypuła 2022 - 2026
//
// =============================================================================================================

'use strict';

function createBareBlocks256Low(config = {}) {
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

    const _ = [];        // unified CPU address space (32 slots: x00..x1F)
    const ADDRESS = {};  // CPU address map (name -> index in _)

    const ALU = Object.freeze({
        'TRUE': { op: 0x0, fn: () => 1 },                                            // 0000 | 55x
        '+':    { op: 0x1, fn: () => (_.aluA + _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0001 |  9x
        '-':    { op: 0x2, fn: () => (_.aluA - _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0010 | 13x
        '|':    { op: 0x3, fn: () => (_.aluA | _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0011 |  1x
        '&':    { op: 0x4, fn: () => (_.aluA & _.aluB)   & DEFINE.WORD_MAX_VALUE },  // 0100 |  9x
        '~':    { op: 0x5, fn: () => (~_.aluA)           & DEFINE.WORD_MAX_VALUE },  // 0101 |  1x
        '<<':   { op: 0x6, fn: () => (_.aluA << _.aluB)  & DEFINE.WORD_MAX_VALUE },  // 0110 |  1x
        '>>':   { op: 0x7, fn: () => (_.aluA >>> _.aluB) & DEFINE.WORD_MAX_VALUE },  // 0111 |  1x
        '==':   { op: 0x8, fn: () => (_.aluA === _.aluB ? 1 : 0) },                  // 1000 |  6x
        '<':    { op: 0x9, fn: () => (_.aluA < _.aluB   ? 1 : 0) },                  // 1001 |  2x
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
    alloc('alu', new Proxy({}, { get: (t, k) => ALU[k].fn() }));               // x00 | 00000 | 98x
    alloc('aluA');                                                             // x01 | 00001 | 43x
    alloc('aluB');                                                             // x02 | 00010 | 42x
    alloc('_emptyA');                                                          // x03 | 00011
    alloc('imm');                                                              // x04 | 00100 | 65x

    // I/O
    alloc('romRow');                                                           // x05 | 00101 |  1x
    alloc('romCol');                                                           // x06 | 00110 |  1x
    alloc('rom', () => B_SHAPES[_.romRow][_.romCol]);                          // x07 | 00111 |  1x
    alloc('ramRow');                                                           // x08 | 01000 |  6x
    alloc('ram', () => DISPLAY[_.ramRow], (v) => { DISPLAY[_.ramRow] = v; });  // x09 | 01001 |  8x
    alloc('keypad', 0);                                                        // x0A | 01010 |  4x
    alloc('tick');                                                             // x0B | 01011 |  2x

    // scratch
    alloc('a');                                                                // x0C | 01100 | 25x
    alloc('i');                                                                // x0D | 01101 | 18x
    alloc('y');                                                                // x0E | 01110 | 16x
    alloc('x');                                                                // x0F | 01111 |  5x

    // state
    alloc('bX');                                                               // x10 | 10000 | 10x
    alloc('bY');                                                               // x11 | 10001 |  6x
    alloc('bR');                                                               // x12 | 10010 | 10x
    alloc('bS');                                                               // x13 | 10011 |  2x
    alloc('bRandomShape');                                                     // x14 | 10100 |  6x
    alloc('key');                                                              // x15 | 10101 |  7x
    alloc('keyRaw');                                                           // x16 | 10110 | 10x
    alloc('keyDown');                                                          // x17 | 10111 |  4x
    alloc('timerKey');                                                         // x18 | 11000 |  7x
    alloc('timerAutoDown');                                                    // x19 | 11001 |  8x
    alloc('tickLast');                                                         // x1A | 11010 |  4x
    alloc('flagRunning');                                                      // x1B | 11011 |  3x
    alloc('flagGrounded');                                                     // x1C | 11100 |  6x
    alloc('_emptyB');                                                          // x1D | 11101
    alloc('_emptyC');                                                          // x1E | 11110
    alloc('_emptyD');                                                          // x1F | 11111

    Object.freeze(ADDRESS);

    // console.log(ADDRESS);

    // =========================================================================================================
    // CODE
    // =========================================================================================================

                                                                    // #000 |       nop
                                                                    // #001 |       if (x00['TRUE']) goto init

    // type: GOTO | called: 1x
    function pixelSet() {
        _.ramRow = _.y;                                             // #002 | pxSt: x08 = x0E
        _.aluA = _.a;                                               // #003 |       x01 = x0C
        _.aluB = _.ram;                                             // #004 |       x02 = x09
        _.ram = _.alu['|'];                                         // #005 |       x09 = x00['|']
    }                                                               // #006 |       if (x00['TRUE']) goto d2

    // type: GOTO | called: 1x
    function pixelClear() {
        _.aluA = _.a;                                               // #007 | pxCl: x01 = x0C
        _.a = _.alu['~'];                                           // #008 |       x0C = x00['~']
        _.ramRow = _.y;                                             // #009 |       x08 = x0E
        _.aluA = _.a;                                               // #010 |       x01 = x0C
        _.aluB = _.ram;                                             // #011 |       x02 = x09
        _.ram = _.alu['&'];                                         // #012 |       x09 = x00['&']
    }                                                               // #013 |       if (x00['TRUE']) goto e2

    // type: GOTO | called: 1x
    function pixelRead() {
        _.aluA = _.x;                                               // #014 | pxRd: x01 = x0F
        _.aluB = _.imm = DEFINE.SIZE_X;                             // #015 |       x02 = x04 = 0x08
        if (_.alu['<']) {                                           // #016 |       if (!x00['<']) goto a1
            _.aluA = _.y;                                           // #017 |       x01 = x0E
            _.aluB = _.imm = DEFINE.SIZE_Y;                         // #018 |       x02 = x04 = 0x10
            if (_.alu['<']) {                                       // #019 |       if (!x00['<']) goto a1
                _.ramRow = _.y;                                     // #020 |       x08 = x0E
                _.aluA = _.a;                                       // #021 |       x01 = x0C
                _.aluB = _.ram;                                     // #022 |       x02 = x09
                _.a = _.alu['&'];                                   // #023 |       x0C = x00['&']
                return;                                             // #024 |       if (x00['TRUE']) goto a2
            }                                                       //      |
        }                                                           //      |
        _.a = _.imm = 1;                                            // #025 | a1:   x0C = x04 = 0x01
    }                                                               // #026 | a2:   if (x00['TRUE']) goto f2

    // type: CALL/RET | called: 2x
    function displayClearTop() {
        while (_.y) {                                               // #027 | dCTp: if (!x0E) goto b1
            _.aluA = _.y;                                           // #028 |       x01 = x0E
            _.aluB = _.imm = 1;                                     // #029 |       x02 = x04 = 0x01
            _.y = _.alu['-'];                                       // #030 |       x0E = x00['-']
            _.ramRow = _.y;                                         // #031 |       x08 = x0E
            _.ram = _.imm = DEFINE.ROW_EMPTY;                       // #032 |       x09 = x04 = 0x00
        }                                                           // #033 |       if (x00['TRUE']) goto dCTp
    }                                                               // #034 | b1:   if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function displayFullRowsClear() {
        _.i = _.imm = DEFINE.SIZE_Y;                                // #035 | dRCl: x0D = x04 = 0x10
        _.y = _.imm = DEFINE.SIZE_Y;                                // #036 |       x0E = x04 = 0x10
        do {                                                        //      |
            _.aluA = _.i;                                           // #037 | c1:   x01 = x0D
            _.aluB = _.imm = 1;                                     // #038 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #039 |       x0D = x00['-']
            _.ramRow = _.i;                                         // #040 |       x08 = x0D
            _.a = _.ram;                                            // #041 |       x0C = x09
            _.aluA = _.a;                                           // #042 |       x01 = x0C
            _.aluB = _.imm = DEFINE.ROW_FULL;                       // #043 |       x02 = x04 = 0xFF
            if (!_.alu['==']) {                                     // #044 |       if (x00['==']) goto c2
                _.aluA = _.y;                                       // #045 |       x01 = x0E
                _.aluB = _.imm = 1;                                 // #046 |       x02 = x04 = 0x01
                _.y = _.alu['-'];                                   // #047 |       x0E = x00['-']
                _.ramRow = _.y;                                     // #048 |       x08 = x0E
                _.ram = _.a;                                        // #049 |       x09 = x0C
            }                                                       //      |
        } while (_.i);                                              // #050 | c2:   if (x0D) goto c1
        displayClearTop();                                          // #051 |       if (x00['TRUE']) call dCTp
    }                                                               // #052 |       if (x00['TRUE']) goto o1

    // type: GOTO | called: 1x
    function displayClear() {
        _.y = _.imm = DEFINE.SIZE_Y;                                // #053 | dClr: x0E = x04 = 0x10
        displayClearTop();                                          // #054 |       if (x00['TRUE']) call dCTp
    }                                                               // #055 |       if (x00['TRUE']) goto q1

    // type: CALL/RET | called: 3x
    function bPixelPrepare() {
        _.aluA = _.bS;                                              // #056 | bPxP: x01 = x13
        _.aluB = _.i;                                               // #057 |       x02 = x0D
        _.romRow = _.alu['+'];                                      // #058 |       x05 = x00['+']
        _.romCol = _.bR;                                            // #059 |       x06 = x12
        _.a = _.rom;                                                // #060 |       x0C = x07
        _.aluA = _.a;                                               // #061 |       x01 = x0C
        _.aluB = _.imm = 2;                                         // #062 |       x02 = x04 = 0x02
        _.x = _.alu['>>'];                                          // #063 |       x0F = x00['>>']
        _.aluA = _.a;                                               // #064 |       x01 = x0C
        _.aluB = _.imm = 0x3;                                       // #065 |       x02 = x04 = 0x03
        _.y = _.alu['&'];                                           // #066 |       x0E = x00['&']
        _.aluA = _.bX;                                              // #067 |       x01 = x10
        _.aluB = _.x;                                               // #068 |       x02 = x0F
        _.x = _.alu['+'];                                           // #069 |       x0F = x00['+']
        _.aluA = _.bY;                                              // #070 |       x01 = x11
        _.aluB = _.y;                                               // #071 |       x02 = x0E
        _.y = _.alu['+'];                                           // #072 |       x0E = x00['+']
        _.aluA = _.imm = DEFINE.SIZE_X_M1;                          // #073 |       x01 = x04 = 0x07
        _.aluB = _.x;                                               // #074 |       x02 = x0F
        _.a = _.alu['-'];                                           // #075 |       x0C = x00['-']
        _.aluA = _.imm = 1;                                         // #076 |       x01 = x04 = 0x01
        _.aluB = _.a;                                               // #077 |       x02 = x0C
        _.a = _.alu['<<'];                                          // #078 |       x0C = x00['<<']
    }                                                               // #079 |       if (x00['TRUE']) ret

    // type: CALL/RET | called: 3x
    function bDraw() {
        _.i = _.imm = 4;                                            // #080 | bDrw: x0D = x04 = 0x04
        do {                                                        //      |
            _.aluA = _.i;                                           // #081 | d1:   x01 = x0D
            _.aluB = _.imm = 1;                                     // #082 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #083 |       x0D = x00['-']
            bPixelPrepare();                                        // #084 |       if (x00['TRUE']) call bPxP
            pixelSet();                                             // #085 |       if (x00['TRUE']) goto pxSt
        } while (_.i);                                              // #086 | d2:   if (x0D) goto d1
    }                                                               // #087 |       if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function bErase() {
        _.i = _.imm = 4;                                            // #088 | bErs: x0D = x04 = 0x04
        do {                                                        //      |
            _.aluA = _.i;                                           // #089 | e1:   x01 = x0D
            _.aluB = _.imm = 1;                                     // #090 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #091 |       x0D = x00['-']
            bPixelPrepare();                                        // #092 |       if (x00['TRUE']) call bPxP
            pixelClear();                                           // #093 |       if (x00['TRUE']) goto pxCl
        } while (_.i);                                              // #094 | e2:   if (x0D) goto e1
    }                                                               // #095 |       if (x00['TRUE']) goto n2

    // type: CALL/RET | called: 5x
    function bIsColliding() {
        _.i = _.imm = 4;                                            // #096 | bCol: x0D = x04 = 0x04
        do {                                                        //      |
            _.aluA = _.i;                                           // #097 | f1:   x01 = x0D
            _.aluB = _.imm = 1;                                     // #098 |       x02 = x04 = 0x01
            _.i = _.alu['-'];                                       // #099 |       x0D = x00['-']
            bPixelPrepare();                                        // #100 |       if (x00['TRUE']) call bPxP
            pixelRead();                                            // #101 |       if (x00['TRUE']) goto pxRd
            if (_.a) return;                                        // #102 | f2:   if (x0C) ret
        } while (_.i);                                              // #103 |       if (x0D) goto f1
    }                                                               // #104 |       if (x00['TRUE']) ret

    // type: CALL/RET | called: 2x
    function bNew() {
        _.bX = _.imm = DEFINE.B_NEW_X;                              // #105 | bNew: x10 = x04 = 0x02
        _.bY = _.imm = DEFINE.B_NEW_Y;                              // #106 |       x11 = x04 = 0x00
        _.bR = _.imm = DEFINE.B_NEW_R;                              // #107 |       x12 = x04 = 0x00
        _.bS = _.bRandomShape;                                      // #108 |       x13 = x14
        _.timerAutoDown = _.imm = DEFINE.AUTO_DOWN_DELAY;           // #109 |       x19 = x04 = 0x0D
        _.flagGrounded = _.imm = 0;                                 // #110 |       x1C = x04 = 0x00
    }                                                               // #111 |       if (x00['TRUE']) ret

    // type: GOTO | called: 1x
    function updateLockDelay() {
        if (_.flagGrounded) {                                       // #112 | uLDl: if (!x1C) goto g1
            _.timerAutoDown = _.imm = DEFINE.AUTO_DOWN_DELAY;       // #113 |       x19 = x04 = 0x0D
        }                                                           //      |
    }                                                               // #114 | g1:   if (x00['TRUE']) goto n4

    // type: GOTO | called: 1x
    function actionLeft() {
        _.aluA = _.bX;                                              // #115 | aLft: x01 = x10
        _.aluB = _.imm = 1;                                         // #116 |       x02 = x04 = 0x01
        _.bX = _.alu['-'];                                          // #117 |       x10 = x00['-']
        bIsColliding();                                             // #118 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #119 |       if (!x0C) goto h1
            _.aluA = _.bX;                                          // #120 |       x01 = x10
            _.aluB = _.imm = 1;                                     // #121 |       x02 = x04 = 0x01
            _.bX = _.alu['+'];                                      // #122 |       x10 = x00['+']
        }                                                           //      |
    }                                                               // #123 | h1:   if (x00['TRUE']) goto n3

    // type: GOTO | called: 1x
    function actionRight() {
        _.aluA = _.bX;                                              // #124 | aRgt: x01 = x10
        _.aluB = _.imm = 1;                                         // #125 |       x02 = x04 = 0x01
        _.bX = _.alu['+'];                                          // #126 |       x10 = x00['+']
        bIsColliding();                                             // #127 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #128 |       if (!x0C) goto i1
            _.aluA = _.bX;                                          // #129 |       x01 = x10
            _.aluB = _.imm = 1;                                     // #130 |       x02 = x04 = 0x01
            _.bX = _.alu['-'];                                      // #131 |       x10 = x00['-']
        }                                                           //      |
    }                                                               // #132 | i1:   if (x00['TRUE']) goto n3

    // type: GOTO | called: 1x
    function actionRotate() {
        _.aluA = _.bR;                                              // #133 | aRot: x01 = x12
        _.aluB = _.imm = 1;                                         // #134 |       x02 = x04 = 0x01
        _.bR = _.alu['+'];                                          // #135 |       x12 = x00['+']
        _.aluA = _.bR;                                              // #136 |       x01 = x12
        _.aluB = _.imm = 0x3;                                       // #137 |       x02 = x04 = 0x03
        _.bR = _.alu['&'];                                          // #138 |       x12 = x00['&']
        bIsColliding();                                             // #139 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #140 |       if (!x0C) goto j1
            _.aluA = _.bR;                                          // #141 |       x01 = x12
            _.aluB = _.imm = 1;                                     // #142 |       x02 = x04 = 0x01
            _.bR = _.alu['-'];                                      // #143 |       x12 = x00['-']
            _.aluA = _.bR;                                          // #144 |       x01 = x12
            _.aluB = _.imm = 0x3;                                   // #145 |       x02 = x04 = 0x03
            _.bR = _.alu['&'];                                      // #146 |       x12 = x00['&']
        }                                                           //      |
    }                                                               // #147 | j1:   if (x00['TRUE']) goto n3

    // type: GOTO | called: 1x
    function actionDown() {
        _.aluA = _.bY;                                              // #148 | aDwn: x01 = x11
        _.aluB = _.imm = 1;                                         // #149 |       x02 = x04 = 0x01
        _.bY = _.alu['+'];                                          // #150 |       x11 = x00['+']
        bIsColliding();                                             // #151 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #152 |       if (!x0C) goto k1
            _.aluA = _.bY;                                          // #153 |       x01 = x11
            _.aluB = _.imm = 1;                                     // #154 |       x02 = x04 = 0x01
            _.bY = _.alu['-'];                                      // #155 |       x11 = x00['-']
            if (_.flagGrounded) return;                             // #156 |       if (x1C) goto k3
            _.flagGrounded = _.imm = 1;                             // #157 |       x1C = x04 = 0x01
        } else {                                                    // #158 |       if (x00['TRUE']) goto k2
            _.flagGrounded = _.imm = 0;                             // #159 | k1:   x1C = x04 = 0x00
        }                                                           //      |
        _.timerAutoDown = _.imm = DEFINE.AUTO_DOWN_DELAY;           // #160 | k2:   x19 = x04 = 0x0D
    }                                                               // #161 | k3:   if (x00['TRUE']) goto n5

    // type: GOTO | called: 1x
    function processKeypad() {
        _.aluA = _.keypad;                                          // #162 | pKpd: x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_DOWN;                           // #163 |       x02 = x04 = 0x01
        _.keyDown = _.alu['&'];                                     // #164 |       x17 = x00['&']
        _.a = _.keyRaw;                                             // #165 |       x0C = x16
        _.keyRaw = _.imm = 0;                                       // #166 |       x16 = x04 = 0x00
        _.aluA = _.keypad;                                          // #167 |       x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_LEFT;                           // #168 |       x02 = x04 = 0x02
        if (_.alu['&']) {                                           // #169 |       if (!x00['&']) goto l1
            _.keyRaw = _.imm = DEFINE.KEY_LEFT;                     // #170 |       x16 = x04 = 0x02
        }                                                           //      |
        _.aluA = _.keypad;                                          // #171 | l1:   x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_RIGHT;                          // #172 |       x02 = x04 = 0x04
        if (_.alu['&']) {                                           // #173 |       if (!x00['&']) goto l2
            _.keyRaw = _.imm = DEFINE.KEY_RIGHT;                    // #174 |       x16 = x04 = 0x04
        }                                                           //      |
        _.aluA = _.keypad;                                          // #175 | l2:   x01 = x0A
        _.aluB = _.imm = DEFINE.KEY_ROTATE;                         // #176 |       x02 = x04 = 0x08
        if (_.alu['&']) {                                           // #177 |       if (!x00['&']) goto l3
            _.keyRaw = _.imm = DEFINE.KEY_ROTATE;                   // #178 |       x16 = x04 = 0x08
        }                                                           //      |
        _.aluA = _.a;                                               // #179 | l3:   x01 = x0C
        _.aluB = _.keyRaw;                                          // #180 |       x02 = x16
        if (_.alu['==']) {                                          // #181 |       if (!x00['==']) goto l4
            _.key = _.imm = 0;                                      // #182 |       x15 = x04 = 0x00
            if (_.keyRaw) {                                         // #183 |       if (!x16) goto l5
                if (!_.timerKey) {                                  // #184 |       if (x18) goto l5
                    _.key = _.keyRaw;                               // #185 |       x15 = x16
                    _.timerKey = _.imm = DEFINE.REPEAT_RATE;        // #186 |       x18 = x04 = 0x02
                }                                                   //      |
            }                                                       //      |
        } else {                                                    // #187 |       if (x00['TRUE']) goto l5
            _.key = _.keyRaw;                                       // #188 | l4:   x15 = x16
            _.timerKey = _.imm = DEFINE.REPEAT_DELAY;               // #189 |       x18 = x04 = 0x04
        }                                                           //      |
        if (_.timerKey) {                                           // #190 | l5:   if (!x18) goto l6
            _.aluA = _.timerKey;                                    // #191 |       x01 = x18
            _.aluB = _.imm = 1;                                     // #192 |       x02 = x04 = 0x01
            _.timerKey = _.alu['-'];                                // #193 |       x18 = x00['-']
        }                                                           //      |
    }                                                               // #194 | l6:   if (x00['TRUE']) goto r2

    // type: GOTO | called: 1x
    function processAutoDown() {
        if (_.timerAutoDown) {                                      // #195 | pADn: if (!x19) goto m1
            _.aluA = _.timerAutoDown;                               // #196 |       x01 = x19
            _.aluB = _.imm = 1;                                     // #197 |       x02 = x04 = 0x01
            _.timerAutoDown = _.alu['-'];                           // #198 |       x19 = x00['-']
        }                                                           //      |
        if (!_.timerAutoDown) {                                     // #199 | m1:   if (x19) goto m2
            _.keyDown = _.imm = 1;                                  // #200 |       x17 = x04 = 0x01
        }                                                           //      |
    }                                                               // #201 | m2:   if (x00['TRUE']) goto r3

    // type: GOTO | called: 1x
    function processActions() {
        if (!_.key) {                                               // #202 | pAct: if (x15) goto n1
            if (!_.keyDown) return;                                 // #203 |       if (!x17) goto n6
        }                                                           //      |
        bErase();                                                   // #204 | n1:   if (x00['TRUE']) goto bErs
        if (_.key) {                                                // #205 | n2:   if (!x15) goto n4
            _.aluA = _.key;                                         // #206 |       x01 = x15
            _.aluB = _.imm = DEFINE.KEY_LEFT;                       // #207 |       x02 = x04 = 0x02
            if (_.alu['==']) {                                      // #208 |       if (x00['==']) goto aLft
                actionLeft();                                       //      |
            } else {                                                //      |
                _.aluA = _.key;                                     // #209 |       x01 = x15
                _.aluB = _.imm = DEFINE.KEY_RIGHT;                  // #210 |       x02 = x04 = 0x04
                if (_.alu['==']) {                                  // #211 |       if (x00['==']) goto aRgt
                    actionRight();                                  //      |
                } else {                                            //      |
                    actionRotate();                                 // #212 |       if (x00['TRUE']) goto aRot
                }                                                   //      |
            }                                                       //      |
            if (!_.a) updateLockDelay();                            // #213 | n3:   if (!x0C) goto uLDl
        }                                                           //      |
        if (_.keyDown) actionDown();                                // #214 | n4:   if (x17) goto aDwn
        bDraw();                                                    // #215 | n5:   if (x00['TRUE']) call bDrw
    }                                                               // #216 | n6:   if (x00['TRUE']) goto r4

    // type: GOTO | called: 1x
    function processLock() {
        if (!_.flagGrounded) return;                                // #217 | pLck: if (!x1C) goto o3
        if (_.timerAutoDown) return;                                // #218 |       if (x19) goto o3
        displayFullRowsClear();                                     // #219 |       if (x00['TRUE']) goto dRCl
        bNew();                                                     // #220 | o1:   if (x00['TRUE']) call bNew
        bIsColliding();                                             // #221 |       if (x00['TRUE']) call bCol
        if (_.a) {                                                  // #222 |       if (!x0C) goto o2
            _.flagRunning = _.imm = 0;                              // #223 |       x1B = x04 = 0x00
        }                                                           //      |
        bDraw();                                                    // #224 | o2:   if (x00['TRUE']) call bDrw
    }                                                               // #225 | o3:   if (x00['TRUE']) goto r5

    // type: GOTO | called: 1x
    function processRandomizer() {
        _.aluA = _.bRandomShape;                                    // #226 | pRnd: x01 = x14
        _.aluB = _.imm = DEFINE.B_SHAPES_STRIDE;                    // #227 |       x02 = x04 = 0x04
        _.bRandomShape = _.alu['+'];                                // #228 |       x14 = x00['+']
        _.aluA = _.bRandomShape;                                    // #229 |       x01 = x14
        _.aluB = _.imm = DEFINE.B_SHAPES_SCALED;                    // #230 |       x02 = x04 = 0x1C
        if (_.alu['==']) {                                          // #231 |       if (!x00['==']) goto p1
            _.bRandomShape = _.imm = 0;                             // #232 |       x14 = x04 = 0x00
        }                                                           //      |
    }                                                               // #233 | p1:   if (x00['TRUE']) goto r1

    // type: ENTRY (falls through to loop)
    function init() {
        _.bRandomShape = _.imm = DEFINE.B_RANDOM_SHAPE_INIT;        // #234 | init: x14 = x04 = 0x00
        _.keyRaw = _.imm = 0;                                       // #235 |       x16 = x04 = 0x00
        _.timerKey = _.imm = 0;                                     // #236 |       x18 = x04 = 0x00
        displayClear();                                             // #237 |       if (x00['TRUE']) goto dClr
        bNew();                                                     // #238 | q1:   if (x00['TRUE']) call bNew
        bDraw();                                                    // #239 |       if (x00['TRUE']) call bDrw
        _.flagRunning = _.imm = 1;                                  // #240 |       x1B = x04 = 0x01
        _.tickLast = _.tick;                                        // #241 |       x1A = x0B
    }                                                               //      |

    // type: ENTRY
    function loop() {
        processRandomizer();                                        // #242 | loop: if (x00['TRUE']) goto pRnd
        while (true) {                                              //      |
            _.aluA = _.tick;                                        // #243 | r1:   x01 = x0B
            _.aluB = _.tickLast;                                    // #244 |       x02 = x1A
            if (_.alu['==']) break;                                 // #245 |       if (x00['==']) goto r6
            if (!_.flagRunning) break;                              // #246 |       if (!x1B) goto r6
            processKeypad();                                        // #247 |       if (x00['TRUE']) goto pKpd
            processAutoDown();                                      // #248 | r2:   if (x00['TRUE']) goto pADn
            processActions();                                       // #249 | r3:   if (x00['TRUE']) goto pAct
            processLock();                                          // #250 | r4:   if (x00['TRUE']) goto pLck
            _.aluA = _.tickLast;                                    // #251 | r5:   x01 = x1A
            _.aluB = _.imm = 1;                                     // #252 |       x02 = x04 = 0x01
            _.tickLast = _.alu['+'];                                // #253 |       x1A = x00['+']
        }                                                           // #254 |       if (x00['TRUE']) goto r1
    }                                                               // #255 | r6:   if (x00['TRUE']) goto loop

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
