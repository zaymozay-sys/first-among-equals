# Нагрузка — предварительный протокол испытаний
tools/pvp-preproduction-load.cjs: реальный локальный HTTP arena handler, singleton JSONB PostgreSQL, 2/10/20/50/100/200/500 synthetic players, 1/5/10/25/50/100/250 активных боёв. Начальные комнаты создаются через queue/session, сохраняются до начала измерения. Одновременный один ход на матч, затем параллельный status каждого игрока. Измеряются median/p95/p99/max, process CPU/RSS, SQL count, sampled lock wait, stored/json bytes, ошибки и совпадение поля/HP/ревизии. Фиксированное логическое время исключает истечение таймера из замера; это burst benchmark, не длительный тест живого трафика, не включает реальную OTP или браузеры и не измеряет CPU PostgreSQL отдельно. Роль и БД wip_pvp_load_qa, Unix socket only, WIP_LOAD_DATABASE=disposable. VPS запрещён. CI записывает pvp-load-results.json. Первый baseline завершён; результаты ниже.
Если p95 неприемлем, сначала выделить read-only polling для неизменённых комнат, затем раздельные строки матчей и очередь с транзакционными блокировками по room_id/account_id. Снимок v1 сохранять до подтверждения миграции. Нужен dual-read dry run, проверка восстановления, TTL и отката; не выполнять миграцию до измерений и согласования.

## Фактические результаты — baseline
Actions 50071364440, job load success, commit a9d620d6f050f3f6a3309c70bc79d3d53bf660f4. Сырые числа в логах и артефакте. Единицы: задержки мс, RSS MiB, JSONB и JSON bytes.
| Players | Matches | Move median | Move p95 | Move p99 | Status median | Status p95 | Status p99 | SQL | Peak RSS MiB | JSON bytes | Stored bytes | Errors/desync |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|2|1|104.24|104.24|104.24|8.49|9.34|9.34|12|73.1|3535|1940|0/0|
|10|5|24.54|33.52|33.52|30.15|47.61|47.61|60|95.2|17314|6786|0/0|
|20|10|29.91|55.26|55.26|39.58|70.46|73.86|120|105.5|34558|12849|0/0|
|50|25|129.69|236.18|245.97|189.53|358.58|373.04|300|160.9|86101|30865|0/0|
|100|50|413.25|834.86|873.20|677.73|1270.46|1324.70|600|270.1|171977|60676|0/0|
|200|100|1568.27|3048.93|3182.82|2626.58|5140.01|5352.16|1200|296.2|344445|120594|0/0|
|500|250|9428.71|18328.85|19149.13|16113.94|30691.70|31988.98|3000|405.1|861964|300186|0/0|
CPU process elapsed at 500: 34534 ms CPU / 51642 ms elapsed, peak 7 sampled lock waiters with 8-connection pool. Not production capacity, fixed logical time, burst and single move per room, not continuous traffic. Cold connection overhead in 2-player sample. Zero errors/desync is not latency acceptance. At 500 polling p95 30.7s exceeds a turn.
 
## Candidate 1: read-only status
New readRoom(user) does one PostgreSQL MVCC query, finds the authenticated user's current room through active mapping; server verifies membership, restores only that game and returns existing redacted view. Used only for v2 status where deadline or result retention has not expired. Otherwise falls back to transaction. Logical deadlines of other rooms can now remain unmaterialized until their own poll or a mutating request; no extension of deadlines. Existing global write path, schema and snapshot unchanged. Concurrent read can represent the snapshot before a simultaneous committed command, as with normal MVCC; next poll refreshes. No production deployment. Expected query count for matrix: 3 per player vs 6; test explicitly checks it and expiry fallback. New measured latency pending; do not claim improvement until CI.
 
## Candidate 2: normalized room storage — design, not implemented
- arena_v2.rooms(id, snapshot, revision, deadline_ms, expires_ms), per-room row lock for mutations, immutable rule/version.
- arena_v2.members(account_id unique, room_id, seat) for authoritative active mapping; keep historical participant IDs inside room until retention. Queue/invites with transactional membership checks, expiry indexes, unique active account constraints; advisory/row locks in consistent order, ordered UUIDs for two accounts. Status reads one indexed room; expired reads route to locked room advancement.
- Atomic rematch/leave must update members and rooms together. Match receipt and state committed together. Match expiry cannot detach a member already assigned another room. No client-supplied user or rating. Result TTL must remain unchanged on retry.
- Migration dry run: validate v1 version, create v2 tables separately, compare reconstructed snapshots including all queue mappings/receipts/RNG/deadlines, run synthetic concurrent workloads and crash recovery; don't duplicate writes in live mode. Cutover only after Work backup and maintenance window with writers stopped. Rollback before v2 writes via original v1; after v2 writes requires tested reverse export of latest state, not stale v1 restoration. Keep old table until explicit approval. No live SQL migration now.

## Candidate 1 — actual confirmed results
CI 50073146367, commit 63ec535c1cc354c4634100671c481c121d7889d9: regression + load success; all six workflows green. Same isolated burst matrix, independently generated room seeds.
| Players | Move p95 ms | Status p95 ms | SQL count | Errors/desync |
|---:|---:|---:|---:|---:|
|2|108.96|8.42|6|0/0|
|10|41.82|18.92|30|0/0|
|20|69.30|22.12|60|0/0|
|50|263.52|47.93|150|0/0|
|100|862.70|92.12|300|0/0|
|200|3199.25|218.67|600|0/0|
|500|19146.82|925.22|1500|0/0|
At 500 status p95 improved 33.2x (30691.70 -> 925.22 ms); total burst 51641.57 -> 21132.74 ms; peak RSS 405.1 -> 327.9 MiB. Mutation latency is still ~19s p95; no claimed improvement to writes. One read-only query, expiry fallback and unknown-account rejection verified. Comparisons are CI burst benchmarks, not real VPS capacity.

## Candidate 2 — implementation in disposable environment
ops/psr/arena-room-store.cjs: normalized room rows with ordered membership and queue metadata. All writers use same advisory transaction lock: shared for regular room commands (plus per-room FOR UPDATE), exclusive for lifecycle or expiry fallback (reconstructs v1 snapshot, writes only if changed). Indexed participant status read. Scope guard compares queue/membership and room identity against immutable precommand copy; commands cannot mutate other rooms. The global lifecycle path still rebuilds changed rows, not final scalable queue. Schema and module hard-gated to disposable wip_pvp_load_qa DB/role; production runtime not wired, no migration on VPS. Reversible import/export preserves v1 order, RNG, receipts, deadlines and state; tests check migration both directions, duplicate request concurrent replay and transaction rollback. SQL size comparison is not identical storage accounting: v2 sum covers room payloads only, excludes member/meta tables and indexes. Same job repeats singleton and v2 matrices; new results pending. Future: differential lifecycle tests, real mixed traffic, indexed expiry and per-account queue transactions; migration approval after measured results.

## Candidate 2 — confirmed results
CI 50075401634 (2a9f9aaf6c88f5e6cbcfc4deaea16adc979be03a), both matrices in same runner; all six workflows passed. P95 ms:
| Players | Singleton move | Room move | Singleton status | Room status |
|---:|---:|---:|---:|---:|
|2|153.88|48.61|11.40|11.66|
|10|35.01|80.45|19.14|13.09|
|20|83.56|33.55|22.97|21.01|
|50|320.66|58.20|50.95|46.50|
|100|947.84|232.46|99.96|88.18|
|200|3629.26|287.10|314.65|157.84|
|500|22024.47|567.72|1080.39|329.29|
500 players: total burst 24271.83 -> 951.52 ms; peak RSS 329.2 -> 245.9 MiB; queries 1500 -> 2000 (more small queries, no global serialization of ordinary moves). All 14 samples zero errors/desync. PVP_ROOM_MIGRATION import/export/reverse/concurrentReplay/rollback true. Scope: separate CI DB only, no live migration, short burst, synthetic accounts. Mixed lifecycle traffic and long-running tests remain. 
