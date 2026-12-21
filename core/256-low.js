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

    const _ = [];        // unified CPU address space (32 slots: x00..x1F)
    const ADDRESS = {};  // CPU address map (name -> index in _)

    const ALU = Object.freeze({
        '+':  { op: 0x0, fn: () => (_.$aluA + _.$aluB)   & DEFINE.WORD_MAX_VALUE },  // 0000 | 10x
        '-':  { op: 0x1, fn: () => (_.$aluA - _.$aluB)   & DEFINE.WORD_MAX_VALUE },  // 0001 | 11x
        '&':  { op: 0x2, fn: () => (_.$aluA & _.$aluB)   & DEFINE.WORD_MAX_VALUE },  // 0010 |  9x
        '|':  { op: 0x3, fn: () => (_.$aluA | _.$aluB)   & DEFINE.WORD_MAX_VALUE },  // 0011 |  1x
        '~':  { op: 0x4, fn: () => (~_.$aluA)            & DEFINE.WORD_MAX_VALUE },  // 0100 |  1x
        '<<': { op: 0x5, fn: () => (_.$aluA << _.$aluB)  & DEFINE.WORD_MAX_VALUE },  // 0101 |  1x
        '>>': { op: 0x6, fn: () => (_.$aluA >>> _.$aluB) & DEFINE.WORD_MAX_VALUE },  // 0110 |  1x
        '==': { op: 0x8, fn: () => (_.$aluA === _.$aluB ? 1 : 0) },                  // 1000 |  4x
        '<':  { op: 0x9, fn: () => (_.$aluA < _.$aluB   ? 1 : 0) },                  // 1001 |  3x
    });

    const randomWord = () => Math.floor(Math.random() * (DEFINE.WORD_MAX_VALUE + 1));

    const RAM = Array.from({ length: DEFINE.SIZE_Y }, randomWord);

    const alloc = (name, init = randomWord(), set) => {
        const addr = _.length;
        ADDRESS[name] = addr;
        _.push(init);
        Object.defineProperty(_, name, set
            ? { get: init, set }
            : typeof init === 'function'
                ? (init.length ? { value: init } : { get: init })
                : { get: () => _[addr], set: (value) => { _[addr] = value; } }
        );
    };

    // CPU registers & combinational ports
    alloc('$data');                                                       // x00 | 00000 | 59x
    alloc('$aluA');                                                       // x01 | 00001 | 41x
    alloc('$aluB');                                                       // x02 | 00010 | 40x
    alloc('_emptyA');                                                     // x03 | 00011
    alloc('$alu', (op) => ALU[op].fn());                                  // x04 | 00100 | 41x
    alloc('$romRow');                                                     // x05 | 00101 |  1x
    alloc('$romCol');                                                     // x06 | 00110 |  1x
    alloc('$rom', () => B_SHAPES[_.$romRow][_.$romCol]);                  // x07 | 00111 |  1x
    alloc('$ramRow');                                                     // x08 | 01000 |  6x
    alloc('$ram', () => RAM[_.$ramRow], (v) => { RAM[_.$ramRow] = v; });  // x09 | 01001 |  8x

    // I/O
    alloc('$tick');                                                       // x0A | 01010 |  2x
    alloc('$keypad', 0);                                                  // x0B | 01011 |  4x
    alloc('_emptyB');                                                     // x0C | 01100
    alloc('_emptyC');                                                     // x0D | 01101
    alloc('_emptyD');                                                     // x0E | 01110
    alloc('_emptyE');                                                     // x0F | 01111

    // scratch
    alloc('a');                                                           // x10 | 10000 | 23x
    alloc('i');                                                           // x11 | 10001 | 18x
    alloc('y');                                                           // x12 | 10010 | 16x
    alloc('x');                                                           // x13 | 10011 |  5x

    // state
    alloc('bX');                                                          // x14 | 10100 | 10x
    alloc('bY');                                                          // x15 | 10101 |  6x
    alloc('bR');                                                          // x16 | 10110 | 10x
    alloc('bS');                                                          // x17 | 10111 |  2x
    alloc('bRandomShape');                                                // x18 | 11000 |  6x
    alloc('key');                                                         // x19 | 11001 |  8x
    alloc('keyDown');                                                     // x1A | 11010 |  4x
    alloc('timerAutoDown');                                               // x1B | 11011 |  8x
    alloc('tickLast');                                                    // x1C | 11100 |  4x
    alloc('flagRunning');                                                 // x1D | 11101 |  3x
    alloc('flagGrounded');                                                // x1E | 11110 |  6x
    alloc('_emptyF');                                                     // x1F | 11111

    Object.freeze(ADDRESS);

    // console.log(ADDRESS);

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

                                                                             // #000 |       nop
                                                                             // #001 |       goto init

    // type: GOTO | called: 1x
    function pixelSet() {
        _.$ramRow = _.y;                                                     // #002 | pxSt: x08 = x12
        _.$aluA = _.a;                                                       // #003 |       x01 = x10
        _.$aluB = _.$ram;                                                    // #004 |       x02 = x09
        _.$ram = _.$alu('|');                                                // #005 |       x09 = x04 = 0x03
    }                                                                        // #006 |       goto #088

    // type: GOTO | called: 1x
    function pixelClear() {
        _.$aluA = _.a;                                                       // #007 | pxCl: x01 = x10
        _.a = _.$alu('~');                                                   // #008 |       x10 = x04 = 0x04
        _.$ramRow = _.y;                                                     // #009 |       x08 = x12
        _.$aluA = _.a;                                                       // #010 |       x01 = x10
        _.$aluB = _.$ram;                                                    // #011 |       x02 = x09
        _.$ram = _.$alu('&');                                                // #012 |       x09 = x04 = 0x02
    }                                                                        // #013 |       goto #097

    // type: GOTO | called: 1x
    function pixelRead() {
        _.$aluA = _.x;                                                       // #014 | pxRd: x01 = x13
        _.$aluB = _.$data = DEFINE.SIZE_X;                                   // #015 |       x02 = x00 = 0x08
        if (_.$alu('<')) {                                                   // #016 |       if (!x04, 0x09) goto #025
            _.$aluA = _.y;                                                   // #017 |       x01 = x12
            _.$aluB = _.$data = DEFINE.SIZE_Y;                               // #018 |       x02 = x00 = 0x10
            if (_.$alu('<')) {                                               // #019 |       if (!x04, 0x09) goto #025
                _.$ramRow = _.y;                                             // #020 |       x08 = x12
                _.$aluA = _.a;                                               // #021 |       x01 = x10
                _.$aluB = _.$ram;                                            // #022 |       x02 = x09
                _.a = _.$alu('&');                                           // #023 |       x10 = x04 = 0x02
                return;                                                      // #024 |       goto #026
            }                                                                //      |
        }                                                                    //      |
        _.a = _.$data = 1;                                                   // #025 | :     x10 = x00 = 0x01
    }                                                                        // #026 | :     goto #106

    // type: CALL/RET | called: 2x
    function displayClearTop() {
        while (_.y) {                                                        // #027 | dCTp: if (!x12) goto #034
            _.$aluA = _.y;                                                   // #028 |       x01 = x12
            _.$aluB = _.$data = 1;                                           // #029 |       x02 = x00 = 0x01
            _.y = _.$alu('-');                                               // #030 |       x12 = x04 = 0x01
            _.$ramRow = _.y;                                                 // #031 |       x08 = x12
            _.$ram = _.$data = DEFINE.ROW_EMPTY;                             // #032 |       x09 = x00 = 0x00
        }                                                                    // #033 |       goto #027
    }                                                                        // #034 | :     ret

    // type: GOTO | called: 1x
    function displayFullRowsClear() {
        _.i = _.$data = DEFINE.SIZE_Y;                                       // #035 | dRCl: x11 = x00 = 0x10
        _.y = _.$data = DEFINE.SIZE_Y;                                       // #036 |       x12 = x00 = 0x10
        while (_.i) {                                                        // #037 | :     if (!x11) goto #052
            _.$aluA = _.i;                                                   // #038 |       x01 = x11
            _.$aluB = _.$data = 1;                                           // #039 |       x02 = x00 = 0x01
            _.i = _.$alu('-');                                               // #040 |       x11 = x04 = 0x01
            _.$ramRow = _.i;                                                 // #041 |       x08 = x11
            _.a = _.$ram;                                                    // #042 |       x10 = x09
            _.$aluA = _.a;                                                   // #043 |       x01 = x10
            _.$aluB = _.$data = DEFINE.ROW_FULL;                             // #044 |       x02 = x00 = 0xFF
            if (_.$alu('<')) {                                               // #045 |       if (!x04, 0x09) goto #051
                _.$aluA = _.y;                                               // #046 |       x01 = x12
                _.$aluB = _.$data = 1;                                       // #047 |       x02 = x00 = 0x01
                _.y = _.$alu('-');                                           // #048 |       x12 = x04 = 0x01
                _.$ramRow = _.y;                                             // #049 |       x08 = x12
                _.$ram = _.a;                                                // #050 |       x09 = x10
            }                                                                //      |
        }                                                                    // #051 | :     goto #037
        displayClearTop();                                                   // #052 | :     call dCTp
    }                                                                        // #053 |       goto #220

    // type: GOTO | called: 1x
    function displayClear() {
        _.y = _.$data = DEFINE.SIZE_Y;                                       // #054 | dClr: x12 = x00 = 0x10
        displayClearTop();                                                   // #055 |       call dCTp
    }                                                                        // #056 |       goto #236

    // type: CALL/RET | called: 3x
    function bPixelPrepare() {
        _.$aluA = _.bS;                                                      // #057 | bPxP: x01 = x17
        _.$aluB = _.i;                                                       // #058 |       x02 = x11
        _.$romRow = _.$alu('+');                                             // #059 |       x05 = x04 = 0x00
        _.$romCol = _.bR;                                                    // #060 |       x06 = x16
        _.a = _.$rom;                                                        // #061 |       x10 = x07
        _.$aluA = _.a;                                                       // #062 |       x01 = x10
        _.$aluB = _.$data = 2;                                               // #063 |       x02 = x00 = 0x02
        _.x = _.$alu('>>');                                                  // #064 |       x13 = x04 = 0x06
        _.$aluA = _.a;                                                       // #065 |       x01 = x10
        _.$aluB = _.$data = 0x3;                                             // #066 |       x02 = x00 = 0x03
        _.y = _.$alu('&');                                                   // #067 |       x12 = x04 = 0x02
        _.$aluA = _.bX;                                                      // #068 |       x01 = x14
        _.$aluB = _.x;                                                       // #069 |       x02 = x13
        _.x = _.$alu('+');                                                   // #070 |       x13 = x04 = 0x00
        _.$aluA = _.bY;                                                      // #071 |       x01 = x15
        _.$aluB = _.y;                                                       // #072 |       x02 = x12
        _.y = _.$alu('+');                                                   // #073 |       x12 = x04 = 0x00
        _.$aluA = _.$data = DEFINE.SIZE_X_M1;                                // #074 |       x01 = x00 = 0x07
        _.$aluB = _.x;                                                       // #075 |       x02 = x13
        _.a = _.$alu('-');                                                   // #076 |       x10 = x04 = 0x01
        _.$aluA = _.$data = 1;                                               // #077 |       x01 = x00 = 0x01
        _.$aluB = _.a;                                                       // #078 |       x02 = x10
        _.a = _.$alu('<<');                                                  // #079 |       x10 = x04 = 0x05
    }                                                                        // #080 |       ret

    // type: CALL/RET | called: 3x
    function bDraw() {
        _.i = _.$data = 4;                                                   // #081 | bDrw: x11 = x00 = 0x04
        while (_.i) {                                                        // #082 | :     if (!x11) goto #089
            _.$aluA = _.i;                                                   // #083 |       x01 = x11
            _.$aluB = _.$data = 1;                                           // #084 |       x02 = x00 = 0x01
            _.i = _.$alu('-');                                               // #085 |       x11 = x04 = 0x01
            bPixelPrepare();                                                 // #086 |       call bPxP
            pixelSet();                                                      // #087 |       goto pxSt
        }                                                                    // #088 | :     goto #082
    }                                                                        // #089 | :     ret

    // type: GOTO | called: 1x
    function bErase() {
        _.i = _.$data = 4;                                                   // #090 | bErs: x11 = x00 = 0x04
        while (_.i) {                                                        // #091 | :     if (!x11) goto #098
            _.$aluA = _.i;                                                   // #092 |       x01 = x11
            _.$aluB = _.$data = 1;                                           // #093 |       x02 = x00 = 0x01
            _.i = _.$alu('-');                                               // #094 |       x11 = x04 = 0x01
            bPixelPrepare();                                                 // #095 |       call bPxP
            pixelClear();                                                    // #096 |       goto pxCl
        }                                                                    // #097 | :     goto #091
    }                                                                        // #098 | :     goto #197

    // type: CALL/RET | called: 5x
    function bIsColliding() {
        _.i = _.$data = 4;                                                   // #099 | bCol: x11 = x00 = 0x04
        while (_.i) {                                                        // #100 | :     if (!x11) goto #109
            _.$aluA = _.i;                                                   // #101 |       x01 = x11
            _.$aluB = _.$data = 1;                                           // #102 |       x02 = x00 = 0x01
            _.i = _.$alu('-');                                               // #103 |       x11 = x04 = 0x01
            bPixelPrepare();                                                 // #104 |       call bPxP
            pixelRead();                                                     // #105 |       goto pxRd
            if (_.a) {                                                       // #106 | :     if (!x10) goto #108
                break;                                                       // #107 |       goto #109
            }                                                                //      |
        }                                                                    // #108 | :     goto #100
    }                                                                        // #109 | :     ret

    // type: CALL/RET | called: 2x
    function bNew() {
        _.bX = _.$data = DEFINE.B_NEW_X;                                     // #110 | bNew: x14 = x00 = 0x02
        _.bY = _.$data = DEFINE.B_NEW_Y;                                     // #111 |       x15 = x00 = 0x00
        _.bR = _.$data = DEFINE.B_NEW_R;                                     // #112 |       x16 = x00 = 0x00
        _.bS = _.bRandomShape;                                               // #113 |       x17 = x18
        _.flagGrounded = _.$data = 0;                                        // #114 |       x1E = x00 = 0x00
        _.timerAutoDown = _.$data = DEFINE.AUTO_DOWN_DELAY;                  // #115 |       x1B = x00 = 0x04
    }                                                                        // #116 |       ret

    // type: GOTO | called: 1x
    function updateLockDelay() {
        if (_.flagGrounded) {                                                // #117 | uLDl: if (!x1E) goto #119
            _.timerAutoDown = _.$data = DEFINE.AUTO_DOWN_DELAY;              // #118 |       x1B = x00 = 0x04
        }                                                                    //      |
    }                                                                        // #119 | :     goto #212

    // type: GOTO | called: 1x
    function actionLeft() {
        _.$aluA = _.bX;                                                      // #120 | aLft: x01 = x14
        _.$aluB = _.$data = 1;                                               // #121 |       x02 = x00 = 0x01
        _.bX = _.$alu('-');                                                  // #122 |       x14 = x04 = 0x01
        bIsColliding();                                                      // #123 |       call bCol
        if (_.a) {                                                           // #124 |       if (!x10) goto #128
            _.$aluA = _.bX;                                                  // #125 |       x01 = x14
            _.$aluB = _.$data = 1;                                           // #126 |       x02 = x00 = 0x01
            _.bX = _.$alu('+');                                              // #127 |       x14 = x04 = 0x00
        }                                                                    //      |
    }                                                                        // #128 | :     goto #202

    // type: GOTO | called: 1x
    function actionRight() {
        _.$aluA = _.bX;                                                      // #129 | aRgt: x01 = x14
        _.$aluB = _.$data = 1;                                               // #130 |       x02 = x00 = 0x01
        _.bX = _.$alu('+');                                                  // #131 |       x14 = x04 = 0x00
        bIsColliding();                                                      // #132 |       call bCol
        if (_.a) {                                                           // #133 |       if (!x10) goto #137
            _.$aluA = _.bX;                                                  // #134 |       x01 = x14
            _.$aluB = _.$data = 1;                                           // #135 |       x02 = x00 = 0x01
            _.bX = _.$alu('-');                                              // #136 |       x14 = x04 = 0x01
        }                                                                    //      |
    }                                                                        // #137 | :     goto #207

    // type: GOTO | called: 1x
    function actionRotate() {
        _.$aluA = _.bR;                                                      // #138 | aRot: x01 = x16
        _.$aluB = _.$data = 1;                                               // #139 |       x02 = x00 = 0x01
        _.bR = _.$alu('+');                                                  // #140 |       x16 = x04 = 0x00
        _.$aluA = _.bR;                                                      // #141 |       x01 = x16
        _.$aluB = _.$data = 0x3;                                             // #142 |       x02 = x00 = 0x03
        _.bR = _.$alu('&');                                                  // #143 |       x16 = x04 = 0x02
        bIsColliding();                                                      // #144 |       call bCol
        if (_.a) {                                                           // #145 |       if (!x10) goto #152
            _.$aluA = _.bR;                                                  // #146 |       x01 = x16
            _.$aluB = _.$data = 3;                                           // #147 |       x02 = x00 = 0x03
            _.bR = _.$alu('+');                                              // #148 |       x16 = x04 = 0x00
            _.$aluA = _.bR;                                                  // #149 |       x01 = x16
            _.$aluB = _.$data = 0x3;                                         // #150 |       x02 = x00 = 0x03
            _.bR = _.$alu('&');                                              // #151 |       x16 = x04 = 0x02
        }                                                                    //      |
    }                                                                        // #152 | :     goto #209

    // type: GOTO | called: 1x
    function actionDown() {
        _.$aluA = _.bY;                                                      // #153 | aDwn: x01 = x15
        _.$aluB = _.$data = 1;                                               // #154 |       x02 = x00 = 0x01
        _.bY = _.$alu('+');                                                  // #155 |       x15 = x04 = 0x00
        bIsColliding();                                                      // #156 |       call bCol
        if (_.a) {                                                           // #157 |       if (!x10) goto #165
            _.$aluA = _.bY;                                                  // #158 |       x01 = x15
            _.$aluB = _.$data = 1;                                           // #159 |       x02 = x00 = 0x01
            _.bY = _.$alu('-');                                              // #160 |       x15 = x04 = 0x01
            if (_.flagGrounded) {                                            // #161 |       if (!x1E) goto #163
                return;                                                      // #162 |       goto #167
            }                                                                //      |
            _.flagGrounded = _.$data = 1;                                    // #163 | :     x1E = x00 = 0x01
        } else {                                                             // #164 |       goto #166
            _.flagGrounded = _.$data = 0;                                    // #165 | :     x1E = x00 = 0x00
        }                                                                    //      |
        _.timerAutoDown = _.$data = DEFINE.AUTO_DOWN_DELAY;                  // #166 | :     x1B = x00 = 0x04
    }                                                                        // #167 | :     goto #214

    // type: GOTO | called: 1x
    function processKeypad() {
        _.$aluA = _.$keypad;                                                 // #168 | pKpd: x01 = x0B
        _.$aluB = _.$data = DEFINE.KEY_DOWN;                                 // #169 |       x02 = x00 = 0x01
        _.keyDown = _.$alu('&');                                             // #170 |       x1A = x04 = 0x02
        _.key = _.$data = 0;                                                 // #171 |       x19 = x00 = 0x00
        _.$aluA = _.$keypad;                                                 // #172 |       x01 = x0B
        _.$aluB = _.$data = DEFINE.KEY_LEFT;                                 // #173 |       x02 = x00 = 0x02
        if (_.$alu('&')) {                                                   // #174 |       if (!x04, 0x02) goto #176
            _.key = _.$data = DEFINE.KEY_LEFT;                               // #175 |       x19 = x00 = 0x02
        }                                                                    //      |
        _.$aluA = _.$keypad;                                                 // #176 | :     x01 = x0B
        _.$aluB = _.$data = DEFINE.KEY_RIGHT;                                // #177 |       x02 = x00 = 0x04
        if (_.$alu('&')) {                                                   // #178 |       if (!x04, 0x02) goto #180
            _.key = _.$data = DEFINE.KEY_RIGHT;                              // #179 |       x19 = x00 = 0x04
        }                                                                    //      |
        _.$aluA = _.$keypad;                                                 // #180 | :     x01 = x0B
        _.$aluB = _.$data = DEFINE.KEY_ROTATE;                               // #181 |       x02 = x00 = 0x08
        if (_.$alu('&')) {                                                   // #182 |       if (!x04, 0x02) goto #184
            _.key = _.$data = DEFINE.KEY_ROTATE;                             // #183 |       x19 = x00 = 0x08
        }                                                                    //      |
    }                                                                        // #184 | :     goto #248

    // type: GOTO | called: 1x
    function processAutoDown() {
        if (_.timerAutoDown) {                                               // #185 | pADn: if (!x1B) goto #189
            _.$aluA = _.timerAutoDown;                                       // #186 |       x01 = x1B
            _.$aluB = _.$data = 1;                                           // #187 |       x02 = x00 = 0x01
            _.timerAutoDown = _.$alu('-');                                   // #188 |       x1B = x04 = 0x01
        }                                                                    //      |
        if (_.timerAutoDown) {                                               // #189 | :     if (!x1B) goto #191
        } else {                                                             // #190 |       goto #192
            _.keyDown = _.$data = 1;                                         // #191 | :     x1A = x00 = 0x01
        }                                                                    //      |
    }                                                                        // #192 | :     goto #249

    // type: GOTO | called: 1x
    function processActions() {
        if (_.key) {                                                         // #193 | pAct: if (!x19) goto #195
        } else {                                                             // #194 |       goto #196
            if (!_.keyDown) return;                                          // #195 | :     if (!x1A) goto #215
        }                                                                    //      |
        bErase();                                                            // #196 | :     goto bErs
        if (_.key) {                                                         // #197 | :     if (!x19) goto #212
            _.$aluA = _.key;                                                 // #198 |       x01 = x19
            _.$aluB = _.$data = DEFINE.KEY_LEFT;                             // #199 |       x02 = x00 = 0x02
            if (_.$alu('==')) {                                              // #200 |       if (!x04, 0x08) goto #203
                actionLeft();                                                // #201 |       goto aLft
            } else {                                                         // #202 | :     goto #209
                _.$aluA = _.key;                                             // #203 | :     x01 = x19
                _.$aluB = _.$data = DEFINE.KEY_RIGHT;                        // #204 |       x02 = x00 = 0x04
                if (_.$alu('==')) {                                          // #205 |       if (!x04, 0x08) goto #208
                    actionRight();                                           // #206 |       goto aRgt
                } else {                                                     // #207 | :     goto #209
                    actionRotate();                                          // #208 | :     goto aRot
                }                                                            //      |
            }                                                                //      |
            if (_.a) {                                                       // #209 | :     if (!x10) goto #211
            } else {                                                         // #210 |       goto #212
                updateLockDelay();                                           // #211 | :     goto uLDl
            }                                                                //      |
        }                                                                    //      |
        if (_.keyDown) {                                                     // #212 | :     if (!x1A) goto #214
            actionDown();                                                    // #213 |       goto aDwn
        }                                                                    //      |
        bDraw();                                                             // #214 | :     call bDrw
    }                                                                        // #215 | :     goto #250

    // type: GOTO | called: 1x
    function processLock() {
        if (!_.flagGrounded) return;                                         // #216 | pLck: if (!x1E) goto #225
        if (_.timerAutoDown) {                                               // #217 |       if (!x1B) goto #219
            return;                                                          // #218 |       goto #225
        }                                                                    //      |
        displayFullRowsClear();                                              // #219 | :     goto dRCl
        bNew();                                                              // #220 | :     call bNew
        bIsColliding();                                                      // #221 |       call bCol
        if (_.a) {                                                           // #222 |       if (!x10) goto #224
            _.flagRunning = _.$data = 0;                                     // #223 |       x1D = x00 = 0x00
        }                                                                    //      |
        bDraw();                                                             // #224 | :     call bDrw
    }                                                                        // #225 | :     goto #251

    // type: GOTO | called: 1x
    function processRandomizer() {
        _.$aluA = _.bRandomShape;                                            // #226 | pRnd: x01 = x18
        _.$aluB = _.$data = DEFINE.B_SHAPES_STRIDE;                          // #227 |       x02 = x00 = 0x04
        _.bRandomShape = _.$alu('+');                                        // #228 |       x18 = x04 = 0x00
        _.$aluA = _.bRandomShape;                                            // #229 |       x01 = x18
        _.$aluB = _.$data = DEFINE.B_SHAPES_SCALED;                          // #230 |       x02 = x00 = 0x1C
        if (_.$alu('==')) {                                                  // #231 |       if (!x04, 0x08) goto #233
            _.bRandomShape = _.$data = 0;                                    // #232 |       x18 = x00 = 0x00
        }                                                                    //      |
    }                                                                        // #233 | :     goto #242

    // type: ENTRY
    function $init() {
        _.bRandomShape = _.$data = DEFINE.B_RANDOM_SHAPE_INIT;               // #234 | init: x18 = x00 = 0x00
        displayClear();                                                      // #235 |       goto dClr
        bNew();                                                              // #236 | :     call bNew
        bDraw();                                                             // #237 |       call bDrw
        _.flagRunning = _.$data = 1;                                         // #238 |       x1D = x00 = 0x01
        _.tickLast = _.$tick;                                                // #239 |       x1C = x0A
    }                                                                        // #240 |       goto loop

    // type: ENTRY
    function $loop() {
        processRandomizer();                                                 // #241 | loop: goto pRnd
        while (true) {                                                       //      |
            _.$aluA = _.$tick;                                               // #242 | :     x01 = x0A
            _.$aluB = _.tickLast;                                            // #243 |       x02 = x1C
            if (_.$alu('==')) {                                              // #244 |       if (!x04, 0x08) goto #246
                break;                                                       // #245 |       goto #255
            }                                                                //      |
            if (!_.flagRunning) return;                                      // #246 | :     if (!x1D) goto #255
            processKeypad();                                                 // #247 |       goto pKpd
            processAutoDown();                                               // #248 | :     goto pADn
            processActions();                                                // #249 | :     goto pAct
            processLock();                                                   // #250 | :     goto pLck
            _.$aluA = _.tickLast;                                            // #251 | :     x01 = x1C
            _.$aluB = _.$data = 1;                                           // #252 |       x02 = x00 = 0x01
            _.tickLast = _.$alu('+');                                        // #253 |       x1C = x04 = 0x00
        }                                                                    // #254 |       goto #242
    }                                                                        // #255 | :     goto loop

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
        targetFps: config.targetFps,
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

                return RAM[row];
            },
        },
        entry: {
            init: (tick) => {
                _.$tick = maskWord('tick', tick);
                $init();
            },
            loop: (tick) => {
                _.$tick = maskWord('tick', tick);
                $loop();
            },
        },
    };
}
