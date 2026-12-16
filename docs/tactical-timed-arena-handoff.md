# Timed tactical arena: staging handoff and gates

Verified parent: PR #30 / Actions 49924932323 succeeded: three synthetic OTP accounts, two participants via invitation, outsider denied, 16 accepted commands, natural dwarf and elf activations, queue, PostgreSQL restart and idempotent replay. Mock mail and disposable database, not production.

New branch: enable existing 30-second server clock and wrong-swap penalty path for explicit faction-experiment-account-timed-v2 rule ID only, with WIP_TEST_DATABASE=disposable guard. Persist deadline and streaks with existing transaction. Server time only; deadline expiry and surrender close timer. Free faction actions are expected not to extend time. Tests cover exact deadline, timeout limit, wrong swap, idempotent retry, snapshot restoration, and all four faction actions. CI not yet confirmed. No changes to ordinary rule ID or deployment.

## Work handoff (not a deployable release)
1. Wait for PR timed integration and all parent CI to pass; review any errors. Keep PR stack intact, do not merge to main automatically.
2. Inspect current deployed PSR server and account API revision; confirm separate staging database/schema and room namespace. Do not run disposable CI database setup against live wip_auth/wip_psr or use the CI-only environment switch in production. Do not reuse a production arena snapshot with timed v2.
3. Implement explicit staging runtime mode, isolated database/credentials, authenticated room selection for this version; maintain existing default protocol and route. Pin exact source commit and vendor core; add migration/rollback tests. Connect actual browser client through existing account session and include stable request ID and target shape. Expose an authenticated staging URL only after those tests pass.
4. Build versioned archive from staging source; checksum and verify manifest; use separate systemd unit, port and reverse proxy path/host; no overwrite of public game or shared database. Verify TLS, origin/CSRF policy, logs without OTP or cookies, service restart, timeout while disconnected, stale/duplicate commands and third-account denial. Use existing mail configuration only through authorized credential mechanism.
5. Two approved test accounts on different devices: OTP login, invite, accept, both play, reload one client, reconnect, restart staging service, surrender/leave, queue. Capture actual revisions and server results, not credentials. If any gate fails, disable staging route and preserve public service.
6. Before production: compare flat versus color progression and HM poison, finalize client UX and timers, version negotiation and schema compatibility, obtain approval. No release claimed.

Scope: no final archive, actual VPS access or public account validation in this PR. The timer integration is still disposable QA, not an authorized production implementation.
