# GitHub Pages: original battle review
- Stable alpha remains at https://zaymozay-sys.github.io/first-among-equals/
- Original battle review is deployed at https://zaymozay-sys.github.io/first-among-equals/preview-original/
- Source candidate pinned to 93f3f99d95960fdffd1a06dabe233509c21eae89, original HM to 0fa804358003972b61193e509531a6ed139d83f3.
- Main game source is unchanged; only the Pages pipeline and its browser check are added. Future candidate updates advance the reviewed pin in pages.yml; the existing alpha and preview are deployed together.
- The candidate is an isolated original-client experiment. No live PvP, no progression, no PSR elixir drops yet. This is not a production release. Original HM repository is read-only for this process.
- The workflow checks the hosted subpath and storage isolation before publishing.

New draft lobby: two arenas (heroes and monsters); both original battle routes tested before deployment. No elixir drops yet.

Illustrated lobby candidate 0a28aa959013fe2aaa13fc240da554d0077a8a87: original PNGs reassembled and hash-verified; published assets WebP Q93 at original resolution. Tests gate deployment.

Candidate a31ebf3bcd1def13a9806c94467f150dd8320709: faction portrait cards, filterable monster gallery, random selection and return restores last opponent. Test gate before deployment; original HM untouched.

Candidate e7dc826ddf74346ca1a327e4b5af3a0024fd5d51: exact supplied approved hall art, byte-identical on desktop, lossless mobile crops, live arena buttons and separate preparation screen. Ranking/rewards and bottom menu not implemented. Test gate before deployment. HM untouched.

Candidate 2c70fc2f2138ec156f58e40ad0d520880a265688: approved art navigation activated; hero form shares training settings, six remaining screens explicitly describe unavailable mechanics. Desktop overlay preserves the original pixels; mobile readable button grid. Browser checks at 1440/390/320; publication gated on CI. Original HM unchanged.

Candidate 4d521c7d237fdf2aeb8c45cbe952efefea9d7458: symmetric lower navigation, Battle centered, lossless original button crops, exact hall source retained. Added center and mirror geometry checks at desktop/mobile widths; deployment gated on CI. HM untouched.

Candidate 5b28e994e9caea4526df16915dbf0bf3efd17598: early gold ring loader with stage-based percentage, image decoding, 100% confirmation and retry/return on timeout. Original HM and approved menu art unchanged. Browser checks gate publishing.

Candidate b7f88c89f8baaac78ce084a21448f4025d7ec108: training hero card with original portraits, faction skills and baseline combat stats from original HM formulas. Tests for four factions at levels 1/50/100 and gender. No persistent progression, gear or talents yet. Artwork unchanged; deployment gated by CI.

Candidate 0564afc3ceb8a2e2078140e5f1d441626502a9d9: fixed hero-card browser test selector; explicit isolated local training hero save/restore with validated name, faction, gender and level, no automatic battle progress. Added HTTP reload, corrupt-record fallback and stable-alpha isolation tests. HM and artwork unchanged. Deployment gated by CI.

Candidate d07b6c3229260b31508abef9f73e6e3b80043c47: training armory with 12 slots, original item artwork, validation, before/after stats and equipment transfer to battle. No permanent inventory or economy. Test gate before deployment. HM unchanged.

Candidate 37d830025e42957d1eeb44a5bea2f965467ebf5d: persistent local training inventory and equipped items; explicit save, validated templates, protected worn items, reload test. No economy or loot. HM and original artwork unchanged. Deployment gated by CI.

Candidate bd5e2bac24913b3647af381f2ced27989f362f09: local inventory favorites, explicit locks, filters and deletion confirmation; reload verification. Deployment gated by CI. HM and artwork unchanged.

Candidate ced748aff534bd0487e2b1a0450e4c34fe0fef86: five named equipment presets with atomic compatibility checks, item reference protection, and persistence. Reload and missing-item rejection tested by CI. HM and artwork unchanged.

Candidate fc42ef32092d951c72bd2467b8165d4b2dbb5dd3: original HM talents, provisional adjustable level 10 unlock, free training reset, local persistence, allocation validation and battle transfer. Reload/locked-rank tests. Rune and socket gates are planned only. HM/art unchanged. Deployment gated by CI.

Candidate 44f816981e3e304b4a2ae7e9824b4803998df73e: original HM rune catalog, rank and slot rules, provisional level 15 introduction, actual eligible tier 3 gear from level 21, persistence and battle preview. CI checks reload, incompatible runes and gear transfer. HM/art unchanged.

Candidate 044eb1505c69bdcbc23493d10f3c40bb10c78f12: original ten guardian gems, two sockets, level 20 gate, item/preset persistence and combat bonus checks. Free training operations; economy and advanced cut/third socket deferred. HM/art unchanged. CI gate.

Candidate fedc83c73f717fc1bb31c2631e8ef823af2be423: training forge with original cut, temper +5 and tier upgrades; retains enhancements and UID references, refuses duplicate collision, validates required wear level. Level 25 provisional cut gate. Added 156-case stat and unlock matrix plus HTTP reload and preset migration checks. Real economy, wear/repair, refit and win-rate simulation deferred. HM/art unchanged; deployment gated by CI.

Candidate f204a983aac80c33b4cfb4d46cd13c1ae7f933f0: no equipment wear, breakage or repair in PSR. Legacy durability ignored; battle outcomes force noWear, repair disabled, PSR forge/stash displays remove repair and durability. Original HM repository and art unchanged. Tests pending CI.

Candidate 9f78dfb5e701156a424219a4c019eb9aecac85c1: separate local progression hero, equal-level AI battle tickets, one-time claim, XP-only reward adapter using HM XP curve, capped at 100. Free training cannot grant progression XP; no gear/talent transfer. Fixed rat PvE baseline, provisional XP, local not server-authoritative. HTTP test simulates reward branch, checks replay and both arena starts. Deployment gated by CI. HM/art unchanged.

Candidate 648f96cd5afebbac2fb9e3f322ab4ecef49fbf89: public Hunt, Arena of Equals and Path of the Champion; legacy dev-only harness; separate hunt save and selectable original opponents. PvP disabled pending real network. Fix dragon portrait in PSR derived battle. Backup source assets in backups/dragon. CI pending.

Candidate bed8f76949d197f87efb2d1a03f9e95e2336fb9a integrates match-five reward grant into actual hunt wave and original-icon nonblocking loot animation. Hosted test verifies visual feedback/cleanup and presentation does not mutate bag. Actual full battle reward and duration tests still needed. Hunt starts with empty bag in this interim stage; persistent stock not implemented. HM unchanged.

Candidate c5657c649c10f3c6bc6588a1c733a494ca0b29d2: hunt duration adapter, one consumable per action, protection ticks on enemy actions, offensive effects on own actions including extras; scroll expiry and count badges; no persistent bag yet. Previous loot animation publication a037a9c succeeded. Browser checks cover power, defense, shared action cap and extra actions; new CI pending.

Public lobby regression fix 3e5d1ca33b5913e7bb7371eb417193862efcb838: restored original hall with nine painted navigation hit targets and two active arena areas (no duplicate cards), honest placeholders for unavailable features. Loader waits for usable layout and treats image decode failure as nonfatal; derived JS/CSS cache-busted by build hash. Hosted regression checks navigate hero/rating, and abort main artwork while keeping the hunt accessible. CI pending; user device issue not yet reproduced. Original art and HM remain unchanged.

Follow-up 3daaf4c7fa84743344b551301d744e4a2cb2fee7: visible mobile crop errors now show a readable arena label; test injects an invalid desktop or mobile artwork response, verifies recovery, and navigates into the hunt. Earlier failed assertion was mobile-only because full hall art is hidden in portrait. No new economy changes until deployment is green.

HM interface preservation 2c9dae8eb567a82bd13445b99f0844fce4a7891a: original style.css and battle-dock.css verified by git blob hashes; original phone detection, skin and responsive layout retained. Restored HM's post-splash resize event, isolated persistence of device preferences, and removed overly broad inventory text suppression. Lobby loader decodes both mobile and desktop crops even if dimensions are initially zero; image errors are nonfatal. Added hosted checks for preference isolation/persistence and responsive geometry on portrait/landscape/desktop. No new economy changes. Pending CI; actual user-device layout not yet visually verified.

Confirmed 0bce2af interface publication passed smoke and hosted original browser tests. Candidate e5a3d9c330c15242d72cabec3ee2c5cb5eb7276b adds isolated persistent hunt stock: validates 16 consumable kinds, commits each grant/spend against active ticket, restores original bag contents, no active buffs survive battle, no old ticket mutations. Existing saves without stock start empty. Scroll of haste is uncolored in original HM. Local browser persistence, not server anti-cheat; simultaneous-tab atomicity not guaranteed. Hosted test checks elixir/scroll storage, consumption, stale ticket, next fight and reload. CI pending. No HM art or UI modifications.

Confirmed persistent hunt stock release 8ab9a63 passed smoke and hosted tests and deployed. Candidate d7e51195ebf28b4f4c8ec102714e21916ac64e93 restores the original ring before slow external resources: deferred scripts retain order; external styles are initially nonblocking and activated before entering the lobby/battle; percentage advances on actual script/image completions and initialization milestones. Required CSS failure keeps recovery controls visible. Added early-paint tests withholding game.js and style.css on desktop and mobile. No artwork or battle layout changes. Percent is weighted stage progress, not measured network bytes. CI pending; real user-device perception not yet checked.

Loader b0d2dca successfully deployed; early-paint tests passed. Candidate e33927db374391b6ef171f3daf285b7ddf8c42f0 awards at most one original combat equipment instance per eligible Hunt victory, atomically with XP/win record; provisional HM chance 20%, per-item rarity weights 6:3:1, 30% previous color (minimum first). No boss-specific bonus yet; noncombat leash/compass excluded. Items retain unique battle-based UID, validated faction/catalogue/tier, cap 500. Original inventory accessible in public equipment section; equip/presets/upgrades persistence not yet wired. Hosted test samples 20,000 rolls and checks victory reward, duplicate rejection, original inventory, next fight. CI pending. No artwork or layout changes.

Equipment reward e2c41f1 successfully deployed (20,000-roll checks passed). Candidate e5fb6dd40a9d5cb60f73cd17c9b0cfb358dfdedf reuses the original HM Inventory armory, item cards and presets; native save in sandbox persists validated loadout, stash positions, favorites and up to five presets in the Hunt record only. Stale revision writes rejected; saving armory invalidates a previously open hunt ticket so old-tab rewards cannot use changed gear. No equipment points or wear. Unsupported economy, rune/gem and reset actions hidden/guarded pending integration. The next battle uses original Gear.statsFor and set bonuses. New browser test clicks native item card, equips, favorites, saves/applies preset, reloads, checks stale revision and battle stats. CI pending. Local storage is not authoritative server protection; upgrades/economy/talents not yet persisted.

Talent candidate 59457e79501bb75d4d53ba51a8b2035a3053d361: original HM talent tree and arithmetic retained (one point per 5 levels, eight talents, rank cap five). Persist in validated armory revision; allow at most one earned increment per save, reject unknown ranks/overspending and changes in battle, preserve existing gear/favorites. Reset remains unavailable until economy. Public talent menu opens original armory hero panel. Added hosted first-threshold fixture and tests for eight original buttons, point spend, rejection, reload and actual battle HP. Candidate QA passed on GitHub Actions (48333294808, 48333294925), including hosted browser checks. No balance tuning yet.

The proposed Pages update pins Hunt candidate `5bda30155ab0fb05080250c3380ac970b4e69de1`. The PR runs the same build and browser checks as Pages, including the new-profile Hunt scenario. Upload and deployment remain restricted to main.

One-turn Hunt boosts persist during extra actions and expire when control passes to the opponent. The hosted browser check exercises both boundaries.

The level-one Hunt roster opens rat, wolf, bandit and goblin. The lobby links directly to equipment and talents and lists future unlocks with their levels.
