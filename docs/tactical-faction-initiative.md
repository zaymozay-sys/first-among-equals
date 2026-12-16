# Initiative-aware national ability diagnostic
Previous diagnostic Actions 49883800355: 8640 fights, all 15 matrix cells produced results. Per faction/profile/gear n=360, all five levels. 
| gear / mode | Human wins | Dwarf wins | Elf wins | Lizard wins |
|---|---:|---:|---:|---:|
|none/disabled|167|190|154|184|
|none/current|150|187|192|190|
|none/multi|196|182|131|197|
|none/forced|192|194|129|191|
|guard/disabled|158|209|143|197|
|guard/current|104|179|204|221|
|guard/multi|151|200|124|244|
|guard/forced|146|202|120|250|
|berserk/disabled|176|190|170|184|
|berserk/current|166|187|179|188|
|berserk/multi|166|186|181|187|
|berserk/forced|166|189|178|187|
Draws omitted from wins. The multi-hit Vow looks promising in no-gear fights, but guard fights still favor poison. Forced activation has no consistently helpful effect. Existing experiments always passed first:'left'; mirrored seats controlled position but suppressed initiative, which is a faction stat. At 100, human initiative 8, elf 14, dwarves/lizards 0 in the no-gear fixture. With real first-move rule their chance changes. This is an experimental design limitation, not a confirmed game bug.
New screen: 5 actual levels x 3 gear profiles x 6 modes x 6 pairs x 2 seats x 12 seeds = 12960 fights. Independent seed 341216. Modes disabled/current with actual initiative, multi fixed first as historical control, multi with actual initiative, currentBroad and multiBroad with additional fire/square/transmute at every legal target. Actual initiative calls createBattle without explicit first, verified against exact first random draw (240 fixtures). Starting side recorded per faction. Other conditions remain unchanged, same deterministic one-action outcome oracle; widened spell policy still not full human or full spell repertoire. No faction ability/stat changes; poison unchanged. No release decisions until results and HM mastery parity. Only QA files.
