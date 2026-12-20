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



</script>