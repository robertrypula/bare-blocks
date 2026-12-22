<script>
labels = {

}
pc =
$ = {
   aluA: 0x01
   flag: 0x02
   romC:
}
romCode = [
    [ '_____', $.aluA, $.flag, '+' 'start', 0x03 ]
    [ 'start', 0x24, 0x03, '+',  '_____', 0x03 ]

    [ 'start |', '    if', '      ', 'keyN', ' ', 'goto end' ]
    [ '      |', '      ', '      ', '    ', ' ', 'goto loop' ]
    [ '      |', '      ', '      ', '    ', ' ', 'addAB()' ]
    [ '      |', '      ', '      ', '    ', ' ', 'return' ]
    [ '      |', 'return', '      ', '    ', ' ', '' ]       // ?
    [ '      |', '      ', ' dst =', '    ', ' ', '', DEFINE_ROW_FULL ]
    [ '      |', '      ', 'aluA =', 'dst ', ' ', '', 0 ]
    [ 'loop  |', '      ', 'aluB =', '    ', ' ', '', 5 ]
    [ '      |', '      ', ' res =', 'alu ', '+', '', 0 ]
]
romConst = [

]

            [ dst: 0b000111, src: 0b011000, value: 0b01111 | _________, dstIndex: 0, srcIndex: 0, condition: 1, gotoOrCall ]


        let $data
        let $aluA
        let $aluB
        let $alu*
        let $dest
        let $src
        let $romRow
        let $romCol
        let $rom
        let $timeMs
        _.bX = _.data

        _.$aluA




+-----------------------------+------------------+----------------------------------------+
|   MICROCODE ROM (3 bits)    | DATA BUS (1 bit) |                                        |
| if_en |   mode   |   dir    | cond_bus (!bus)  | Action                                 |
+-------+----------+----------+------------------+----------------------------------------+
|   0   |    X     |    X     |        X         | PC = PC + 1 (normal instruction)       |
+-------+----------+----------+------------------+----------------------------------------+
|   1   | 0 (goto) |    X     |        0         | PC = PC + 1 (condition false)          |
|   1   | 1 (c/r)  | 0 (call) |        0         | PC = PC + 1 (condition false)          |
|   1   | 1 (c/r)  | 1 (ret)  |        0         | PC = PC + 1 (condition false)          |
+-------+----------+----------+------------------+----------------------------------------+
|   1   | 0 (goto) |    X     |        1         | goto target (PC = target)              |
|   1   | 1 (c/r)  | 0 (call) |        1         | call target (push PC + 1, PC = target) |
|   1   | 1 (c/r)  | 1 (ret)  |        1         | ret         (PC = pop())               |
+-------+----------+----------+------------------+----------------------------------------+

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


alu['<<']

    const IF = 1;
    const GOTO = 0;
    const CR = 1
    const JZ  = 1
    const JNZ  = 0;
    const __ = 0;
    const __________________ = 0;



    _.y = _.imm = DEFINE.SIZE_Y;                                // #036 |       x0E = x04 = 0x10
    ['    ', __, ____, ____,   y, imm, DEFINE.SIZE_Y]

    if (!_.alu['==']) {                                         // #044 |       if (x00['==']) goto c2
    ['    ', IF, GOTO, JZ, alu['=='], alu, 'c2']

    if (!_.flagGrounded) return;                                // #217 | pLck: if (!x1C) goto o3
    ['pLck', IF, CR  , RET,  ___, flagGrounded, __________________]

    processLock();                                              // #250 | r4:   if (x00['TRUE']) goto pLck
    ['    ', IF, GOTO  , JNZ,  alu['TRUE'], alu, 'pLck']

    // empty line                                               // #000 |       nop
    ['    ', __, ____  , ____,  __, __, __________________]


    _.aluB = _.ram;                                             // #011 |       x02 = x09
    ['    ', __, ____  , ____,  aluB, ram, __________________]



[
['', IF, GOTO, ____, 0x23, 0x00, D.WORD_MAX_VALUE]
[IF, ____, CALL, 0x00, 0x00, ]
]
                         // #234 | init: x18_rnd = x00_imm = 0x00    | 100 00000 00000 00000000


        '+':  { op: 0x0, fn: () => (_.aluA + _.aluB)   & D.WORD_MAX_VALUE },  // 0000 |  9x
        '-':  { op: 0x1, fn: () => (_.aluA - _.aluB)   & D.WORD_MAX_VALUE },  // 0001 | 12x
        '&':  { op: 0x2, fn: () => (_.aluA & _.aluB)   & D.WORD_MAX_VALUE },  // 0010 |  9x
        '|':  { op: 0x3, fn: () => (_.aluA | _.aluB)   & D.WORD_MAX_VALUE },  // 0011 |  1x
        '~':  { op: 0x4, fn: () => (~_.aluA)           & D.WORD_MAX_VALUE },  // 0100 |  1x
        '<<': { op: 0x5, fn: () => (_.aluA << _.aluB)  & D.WORD_MAX_VALUE },  // 0101 |  1x
        '>>': { op: 0x6, fn: () => (_.aluA >>> _.aluB) & D.WORD_MAX_VALUE },  // 0110 |  1x
        '==': { op: 0x8, fn: () => (_.aluA === _.aluB ? 1 : 0) },                  // 1000 |  4x
        '<':  { op: 0x9, fn: () => (_.aluA < _.aluB   ? 1 : 0) },                  // 1001 |  3x

</script>