# Передача работы
08.12.2026. Статус: начальная документация. Существующий ХМ не изменён. Первичный аудит ХМ: 584914b8f4295413d9f02a88c2296d26c482d0cd (2.9.3). Пользователь создал два private-репозитория. Документы разнесены по темам из концепции 07.12.2026; предложения не считаются утверждёнными. Игровой код пока не создан, тесты не запущены.
Следующий шаг: детальный аудит зависимостей Engine, существующих тестов поля и серверных правил, подготовка изолированного минимального пакета с тестами эквивалентности. Не менять main ХМ. В проектировании ПСР продолжить прогрессию, фракции и таланты. Правила работы — AGENTS.md.

Подключён проверенный game-core d1ff5850aa7fad3195dd44dc27015ea34398ba25 (vendor-lock.json, исходные blob SHA), временный snapshot без токенов. src/development-rules.cjs и src/session.cjs дают отдельные конфигурации PvE/PvP, сборку героя и локальные команды через протокол. PvE использует синтетического противника; PvP — локальное моделирование, не сеть. CI success (48053509008, 69f8443c42ea1fb67dccd0820023b6d3ff490206): 20 файлов, 20 сборок героя, 1672 воспроизводимых действия, 30/30 завершённых боёв. Первый запуск обнаружил отсутствие инициализации RNG локального адаптера; исправлено, vendor не изменён. Версия 0.0.0 — технический placeholder, не релиз. Далее: настоящий каталог существ, интерфейс и постоянный серверный адаптер. ХМ и графика не изменены.

Подключён настоящий каталог ХМ: 89 видов, 1–100 уровней; dev/bestiary-source.json содержит исходные портреты и SHA. docs/bestiary.md. Исходные формулы и платные приёмы, рой, драконье снаряжение; отдельные награды/элита/AI и графика ещё не подключены. CI success (48054629855, ddd6455af9b77be70e7e806ae1d81c1be778c241): 8900 проекций, 445 сборок, 3 размера роя, 15/15 боёв и предыдущие 30/30. Первый CI выявил массив из VM с другим прототипом, исправлено создание native-массива. Далее — первый интерфейс выбора противника. ХМ не изменён.

Первый локальный Зал испытаний и бой: npm start, src/local-web.cjs, public/, docs/ui-prototype.md. Перенесены 9 оригинальных WebP с совпадением SHA; остальные 85 портретов доступны через точный импорт из локального checkout. CI success (48056007945, 2a6f6f48a299af779a8011d3cd135d23c1a64401): HTTP — 89 видов, 9 исходных файлов, 48 действий завершённого боя, проверки origin/revision/side; Chromium — 1440 и 390, каталог/поиск/уровень/бой/обмен/возврат, без JS-ошибок и горизонтального переполнения. Первый browser CI не прошёл из-за waitForFunction, запрещённого CSP; исправлен тест, политика не ослаблена. Без публичной сети, реального таймера, полноценного ИИ, постоянного прогресса и наград. Далее — CI, перенос оставшихся портретов, художественная ревизия и интеграция ИИ/сохранений. ХМ не изменён.

Перенесены все 89 портретов + 5 файлов поля, всего 94 исходных WebP, SHA совпадают. Зал испытаний переработан в иллюстрированный архив с миниатюрами, выбором цветов и модальным просмотром портрета; проверка на 1440/390/320, снимки в артефакте CI. CI ещё не подтверждён; визуальный осмотр отдельно. Далее — оформление боя, ИИ и сохранения. ХМ не изменён.


CI Зала испытаний 48058508945 пройден. В отдельной ветке ui/battle-arena начата художественная ревизия боя: рамка арены, карточки бойцов, индикатор активной стороны, блок действий, адаптация 1440/390/320, снимки боя в CI. Исходные изображения, API, ядро и ХМ не изменены. Новый CI и визуальная приёмка ещё не подтверждены. Версия не изменена.


CI первоначального оформления боя 48062491702 и 48062525123 пройден. В ui/battle-arena добавлена панель подтверждённого последнего действия, чистое изменение ХП обеих сторон (не разбивка по внутренним событиям), оформление исхода, короткие отключаемые анимации, сброс подсказок при новом бою. Новые браузерные проверки и снимки обратной связи; новый CI и визуальный осмотр пока не подтверждены. Ядро и оригинальные изображения не изменены.


CI обратной связи 48063013225 / 48063023792 пройден. Добавлены карточки 13 заклинаний, фракционного действия и расходников с типографическими знаками, метками выбора цели, количеством и зарядом. Добавлена отмена прицеливания. Стоимость, уровни открытия и возможность применения по-прежнему проверяет ядро; отдельные оригинальные иллюстрации заклинаний ещё не импортированы. Новый CI и визуальный осмотр не подтверждены. Для демонстрации нужен локальный Node.js 22 или защищённый тестовый сервер; открытый локальный адаптер не публиковать.


CI карточек 48063417486 / 48063428670 пройден. В ui/battle-arena импортированы 20 исходных WebP (13 заклинаний, 4 фракционных приёма и 3 типа эликсиров) из ХМ 584914b8: SHA скопированных blob совпадают. Карточки используют исходное искусство без обрезки; названы фракционные приёмы. Манифест и HTTP-тесты расширены до 114 файлов, браузерный тест проверяет загрузку картинок. CI нового коммита и визуальная приёмка ещё не подтверждены. ХМ не изменён.


CI иллюстраций 48065566178 / 48065582826 пройден. Добавлены 8 оригинальных портретов и 4 герба ХМ 584914b8 с идентичными SHA (126 файлов в манифесте). Выбор мужского/женского облика в зале и перенос выбранного портрета в бой — косметический, без изменения протокола, фракционных характеристик или сохранений. Браузерные проверки всех 8 сочетаний, загрузки гербов и облика в бою добавлены; новый CI и визуальная приёмка не подтверждены. ХМ не изменён.


CI портретов 48065966867 / 48065977006 пройден. Добавлена экспериментальная статическая PvE-альфа: сборка esbuild, фиксированные лексические обёртки исходных legacy-модулей вместо runtime VM, браузерный API-адаптер, отдельный тест file:// на 1440/390/320, архив только после успешного теста. Без аккаунтов/сохранений/онлайн-PvP. Исходное ядро и ХМ не изменены; новую сборку CI пока не подтвердил. Публичный доступ не включён; публикацию отдельного статического пакета согласовать.


Офлайн-альфа CI 48067116200 / 48067124899 пройдена. Доступный архив: https://github.com/zaymozay-sys/first-among-equals/actions/runs/48067116200/artifacts/16169159435. Добавлены .nojekyll, тест размещения на вложенном HTTP-пути и инструкция отдельной публикации. Новый CI не подтверждён. Создание репозитория и настройка Pages требуют действий владельца; сайт пока не опубликован. ХМ не изменён.


CI вложенного пути 48070340886 / 48070349813 пройден. Владелец сделал first-among-equals публичным (get_repo подтвердил public). Добавлен workflow Pages на main с проверками до deploy; отдельный репозиторий не нужен. Владелец выбирает GitHub Actions в Settings → Pages. До merge и успешного deploy публичная ссылка не подтверждена. ХМ не изменён.


Ветка ui/shared-board-integration создана от main, не от старой имитации. Подключены точные файлы browser/ из game-core 036fe348fe977874303b6ceace63d9469361834c (PR2, CI 48090402354 success), с проверкой blob SHA. ПСР использует оригинальные buildBoard/createTile/setPos/showCross/hideCross, золотую рамку без перекодирования, исходный CSS. Прозрачный слой кнопок оставлен для клавиатуры и доступности. Пока синхронизация подтверждённого состояния мгновенная: общий адаптер событий и звуков при ходе ещё не подключён, не утверждать полную анимацию. Регрессия ХМ ещё выполняется, новый CI ПСР и визуальное сравнение не подтверждены. Не merge и не публиковать до проверки.

CI первого подключения: Node/локальный Chromium success, offline-preview failure из-за относительного URL рамки (shared/art вместо art). Исправлен URL в host CSS. Подключён общий адаптер воспроизведения из game-core 1ab454e7b93cc7efd8d49a71318d3b74f047df43 и точный browser Engine из закреплённой версии ПСР, проверка SHA. Реальные swap/wave события доверенного адаптера проецируются без скрытых камней, воспроизведение использует оригинальные DOM-операции, звук и паузы; при спецсобытиях/пополнении пока синхронизация конечного поля. Проверка браузерного обмена и сбора добавлена. CI новых коммитов ещё не подтверждён; визуальное сравнение и остальные эффекты предстоят. Не merge до проверки.

CI базовых анимаций ПСР push 48091866273 success, game-core PR 48091746055 success. Закреплён общий playback 45f89580ea003f27c1872feb22e5f62dab91f897: огонь, захват, выпад, превращения, закалка, прилив, лечение, фракционные трансформации, молния (звук), шалость и терминальное пополнение. ПСР передаёт цель действия и подключает оригинальный дождь/свечение. При расхождении DOM с публичным снимком принудительная синхронизация. Хаос, скрытые клетки и пополнение перед последующими изменениями поля ещё требуют точных промежуточных снимков. Новый CI и визуальная приёмка не подтверждены, не публиковать.

CI предыдущей версии PSR push 48092370094 success; game-core 48092265503 success. Подключён точный battle.cjs и shared playback из game-core e2527c894feb0cba193f1bedb2f5dd7986c5ddcf. В vendor-lock для battle.cjs закреплена отдельная ревизия, остальные файлы прежнего pin. Opt-in presentationEnabled только в dev PvE: точная перестановка Хаоса и промежуточный снимок пополнения, без изменения RNG, расчётов и публичной проекции протокола. Скрытое поле по-прежнему безопасно синхронизируется без подробной анимации. Новые тесты CI ещё не подтверждены; релиза нет.

Core CI 48093312887 and PSR PR CI 48092829534 success. Owner explicitly forbids changes/replacement of HM modules; PR106 must remain unmerged without separate approval. PSR now uses shared reconcilePublicBoard from a6a1cf28dced7242e9d132702cd891b659f74eb0, preserving unchanged tile elements across public snapshot sync, removing real art/value when concealed, restoring only public values on reveal. Added detached browser veil test and deterministic live session Chaos/refill/privacy test. Hidden intermediate playback remains intentionally disabled, no HM writes. New CI and visual acceptance pending.

CI game-core 48094471093 and PSR 48094636627 all passed: 30/30 battles, 1723 deterministic actions, 127 original art blobs, 10 exact Chaos, 34 refills, 198 concealed actions with no private playback; 1440/390/320 local and offline/subpath. Downloaded actual PSR screenshots (artifact 16182842469) and original HM release screenshots (16149831046); visually inspected desktop and 390px PSR and HM result overlay. Original HM screenshot covered by result modal, so exact pixel parity not established. PSR board visibly smaller than intended, original gold WebP alpha bounds verified 105..921 of 1024. Adjust host frame padding from 14.106% to 6%, desktop center to max 700px; no image edits or shared renderer changes. Added geometry, gem ratio and frame-art checks. Local Chromium blocked by environment policy; updated CI and screenshots pending. HM untouched, no merge or release.

CI larger field 48095720215: all 3 jobs passed; screenshots 16183489071 visually inspected at desktop and mobile, frame visible, no horizontal clipping of visible frame. New test-only immutable HM CSS/source fixture from 0fa804358003972b61193e509531a6ed139d83f3 and deterministic same-board computed-style comparison at 1440/390/320 with paired screenshots. It does not change HM or ship fixture in preview. New CI pending; exact screenshot pixel parity still not claimed. Owner approval required before HM changes.

Owner rejected visual resemblance of PR3: requires whole original HM battle screen, only PSR-specific long-line elixir drop. New branch ui/original-hm-battle; original source files pinned byte-for-byte in dev/original-hm and CSS reference, test and plan docs/original-battle-port.md. Not yet integrated, do not publish previous candidate; HM untouched.

Original battle candidate build: separate GitHub Actions job checks out pinned public HM, copies original js/css/art/fonts/icons verbatim; validates original source and frame hashes. Original game.js, fighter panels, magic, bag, layout, animation, AI and mechanics are actually run in this test build. Only index/bootstrap routing and isolated in-memory profile added. Map initializes for compatibility but hidden, no live network or permanent saves. First boot/viewport smoke pending; no release, no PSR hall integration or elixir policy yet. Existing old smoke failed in earlier candidate (not assumed passing); separate original-client workflow is the acceptance path. HM untouched.

Owner corrected: PSR retains both PvE monsters and PvP-like hero duels. Draft lobby with two separate arenas, hero faction/gender/level and monster searchable catalog/level. Hero opponents use original HM setupShadow via MapView.startSpecial, monster opponents original startTraining; original combat JS/CSS/art unchanged. Hero mode AI-only for now; no rewards/persistence/elixir drop. Return routes to lobby. CI checks both paths on all 3 widths. Publish only after successful tests; HM unchanged.

Owner approved grand fantasy concept. Two original 1536×1024 PNG illustrations preserved in Library and Drive; exact chunked source bytes committed under dev/art-originals with SHA256 manifest, verified and converted at build to full-resolution WebP Q93, no original HM art changed. New PSR-only lobby uses two arched illustrated arena cards, real text/controls, gold frame, responsive layout, same opponent routing. Tests verify images load and viewport width. New CI pending. No battle changes.

Illustrated preview deployed successfully (48106292468). Improved real opponent selection: four clickable original faction portraits, searchable/filterable original monster gallery, base HP estimates explicitly labelled, random opponents at own level, lobby return restores selected arena/opponent. All original art and battle sources untouched. New CI pending.

Owner explicitly requires approved supplied illustrated screen, not previous two-card approximation. Exact 1672x941 uploaded WebP preserved byte-for-byte with SHA256 and Library/Drive copies. Main hall uses this full image with accessible hit areas over original CTA plaques; on portrait phones, lossless original crops of the title and two panels stack vertically. Real opponent controls now on separate preparation screen with back button; existing selection, original battle client and art remain unchanged. Bottom-menu sections, ranking, rewards not yet available (explicit visible note). New CI pending; no claim of visual acceptance until actual screenshots.


Approved hall navigation: all seven painted tabs, Back and Settings now wired without altering original art. Hero configuration reuses the training form and retains inputs across navigation. Gear/talents/quests/rating/chronicle/settings have explicitly non-operational feature status screens; no invented progression, ranks or rewards. Added responsive menu browser coverage. HM unchanged. Publication subject to CI.


Symmetry correction: approved hall original hash unchanged. Desktop lower strip now composed from nine native-resolution lossless PNG crops of original navigation artwork; mirrored column widths center Battle at exactly 50%, mobile remains a symmetric 3x3 grid. Top 88.2% of original scene unchanged. Browser assertions verify center and mirrored pairs. No HM changes.


PSR-only early inline gold ring loading overlay, boot milestones 5/40/65/85/100, readiness event plus visible image decoding, brief 100% confirmation, timeout with retry/return, immediate overlay on arena navigation. No fake timed percentage; original HM and original hall art unchanged. Browser assertions for completed loader in lobby and both battle routes. Publication subject to CI.


Hero section: original faction portrait/title/description and racial skill, 11 naked-hero attributes from HM Combat.heroPreview and actual Combat power/armor formulas, level and next-level XP reference. Training settings shared with both arenas; no persistent progression or equipment/talents yet. Added tests for four factions at levels 1/50/100 and gender changes. Existing artwork and HM untouched. CI gate before publication.


Training hero save: explicit save/restore name/faction/gender/level, native storage restricted to one versioned PSR-specific key while HM client retains memory-only storage; invalid or unavailable records handled. Query overrides are transient and do not overwrite saved hero. Fixed previous browser test strict selector (two status paragraphs). No persistent battle progression or rewards yet. Artwork unchanged. CI pending.


Training armory: 12 combat slots (leash/compass deferred), original HM item art and item catalog, tier/faction/slot checks, two-handed rules, gear/set stat previews, equip/remove and sanitized query transfer to both battle routes and back. No gear points, no shop/inventory or persistent equipment yet. Test adds equipped sword verification in battle. HM/art untouched, publication pending CI.


Local training inventory: add/equip/remove/delete unequipped items, unique item+tier identity (one copy per template), 500-entry cap, explicit save of hero/gear/items in existing versioned PSR key, old hero-only saves supported, validated on reload and battle query. No currency or loot. HM unchanged. Browser checks verify worn-item protection and unequip retention; HTTP reload test added on main. CI pending.


Inventory favorites and explicit item protection: separate persisted flags by validated UID; filter all/favorite/protected/worn; deletion blocked for worn, favorite or protected items, confirmation for other deletion. Manual local save, compatible with existing saves. Progressive feature unlock proposal (levels TBD) documented on main; no rune/socket rules implemented yet. HM and art untouched. CI pending.


Five named local gear presets: UID-based references (no copied items), validation on equip with atomic all-or-nothing switch, create/update/rename/delete with confirmation for overwrite/removal, protection of all referenced items from deletion, persisted with hero inventory and backwards-compatible. Browser test covers 5 limit, apply and protected unequipped item. Upgrades/runes/gems not implemented yet; UID references designed to retain those when added. CI pending; HM/art unchanged.


Training talents: original HM Talents tree/points/ranks/bonuses (8 nodes, 3 branches), adjustable provisional PSR level-10 access, free training reset, manual save, validated URL and storage inputs, original battle Profile.data.talents integration and gear comparison. Below threshold bonuses stripped. Rune/socket thresholds recorded as provisional config only, not yet implemented. Tests include closed section, allocation limit and battle max HP parity. HM/art unchanged, CI pending.


Training runes: original HM rune catalogue, weapon restrictions, colour-based sockets (tier 3–5 one; tier 6+ two) and rank scaling. PSR UI visible from provisional level 15, first eligible gear level 21. Insert/replace/remove on selected equipped item; free for training; canonical inventory identity preserves rune fields during unequip/re-equip and preset switches; saved with existing item records, validated on load, rank capped in active battle gear. Preview uses original Runes.bonusForGear. Tests for tier-3 vitality rune, re-equip and battle HP. No gem sockets or economy yet. CI pending. HM/art unchanged.


Training gem inlay: original ten guardian gemstones, original art assets items/stone-1..10, two socket cap, original Stones.gemBonus applied through existing Runes.bonusForGear in preview and actual combat. Free drill/insert/replace/extract for training, provisional level 20 gate enforced in active equipment, persistence through item identity and presets; malformed gem colors/extra slots sanitized. No real consumption, third merit socket, or gem upgrades/cut yet. Browser test covers two sockets, preservation and level restriction. HM/art unchanged. CI pending.


Training forge: original Stones.cutBonus/beltCap, Gear.temperCost and +5 cap, Gear.setTier with proportional durability. Cut shown and active at provisional level 25; tier upgrades require next wear level and reject duplicate item+tier to avoid losing items. Upgrade migrates UID references in inventory, flags and presets; runes/gems/cut/temper/durability preserved. Free training only; resource costs, repair, actual wear, refit and real economy deferred. Browser tests check cap, upgrade persistence and actual battle attributes. HM/art untouched, CI pending.

Added deterministic enhancement matrix: 156 combinations (4 factions × 13 boundary levels × 3 loadouts) comparing the lobby preview with original HM stat formulas; validates feature gates, socket/rank caps, talent budget, upgrade collisions, durability ratio and missing preset references. This is formula validation, not full win-rate balance simulation. CI not yet verified.


User decision: PSR has no equipment durability, breakage, or repair. Legacy dur discarded during normalization, upgrades preserve other enhancements only; Profile.battleEnd forces noWear, wearLoss no-op and repairItem disabled in PSR sandbox. Derived preview legacy stash repair filter/durability and forge repair tab removed after original hash verification. HM repository unchanged. Test checks win/loss/flee, direct wear calls, repair disabled and legacy broken items restored. CI pending.


Local progression alpha: separate fixed-key progression record (new hero level 1, no training gear/talents/XP); one-use battle tickets claimed before boot, equal-level AI shadow or rat; reward adapter intercepts original grantRewardsBase only for claimed progression battle, requires hero action and unedited HP, grants original equal-level baseline XP, caps at level 100, updates victory XP and level text. Training unchanged. Local-only, not cheat-proof or server-authoritative; fixed rat is temporary, no economy/loot yet. HM repo and art unchanged; original game.js verified before narrow derived adapter. CI pending.


Approved public modes: Path of the Hunter (PvE standalone XP), Arena of Heroes -> Arena of Equals and Path of the Champion (both live PvP, unavailable until networking; no bot substitute). Public preview no training controls; legacy development harness only explicit dev=1, isolated save key. New hunt key never inherits prior mixed progression. PvE selects from original monster unlock ladder and equal level. Dragon avatar uses registered monster art instead of fallback in derived preview. HM repository untouched. CI pending.

Public hunt first integration: per real maximal 5/6 line (each cascade), 16-way color pool via BattleRand, original consumable APIs and icons. Starts with empty bag; legacy effects and combat application remain until next duration adapter; inventory not yet persisted between battles. Presentation is nonblocking fixed overlay, reduced-motion fallback, source flash and bag flight. No HM changes, no live PvP. CI pending.

## Оружейная «Пути охотника»

Ветка `work/hunt-enhancements` подключает родную карточку предмета ХМ к сохранению рун и гнёзд ПСР. Изменение предмета и расход материалов записываются вместе. Комплекты, избранное и экипировка продолжают ссылаться на тот же UID. Операция со старой ревизией отклоняется. Открытие разделов следует предварительным порогам существующего кандидата, без изменения баланса ХМ.

Добыча материалов и интерфейс кузницы для закалки, огранки и смены цвета требуют отдельного подключения. Браузерный сценарий использует тестовый запас материалов. Ветка предназначена для проверки и не запускает публикацию Pages.

Карточка предмета в проверочной ветке также выполняет закалку, огранку и повышение цвета через ту же запись ПСР. Chromium на 1440 и 390: на тестовом запасе проверены списание, сохранение после перезагрузки и перенос всех улучшений в следующий бой. Для повышения цвета используется основной рецепт ХМ. Добыча материалов остаётся следующим этапом перед публикацией.

Монеты и обычные ресурсы «Пути охотника» рассчитываются через оригинальную `Bestiary.rollDrops` с видом, уровнем и цветом побеждённого монстра. Монеты учитывают фракционный бонус. Результат боя сохраняет добычу одной записью с опытом и победой. Руны и пробойники в ХМ покупаются в мастерской, самоцветы связаны со стражами и скорпионами подземелья. Для них у ПСР пока отсутствуют игровые источники.

В «Путь охотника» добавлены десять цветных скорпионов из бестиария ХМ. Доступ определяется исходным порогом вида. При победе скорпион может дать один камень своего цвета по формуле ХМ для первого этажа (1,5%), поскольку в этом режиме этажей нет. Камень сохраняется вместе с остальной наградой. Отдельные стражи подземелья, руны и пробойники ещё требуют игровых источников.

Для добычи самоцветов добавлены отдельные бои со стражами на основе голема ХМ. В ПСР они открываются вместе с инкрустацией, новые цвета — по мере роста ранга героя, бой идёт на уровне героя. Используется оригинальный Stones.dropCount: один камень гарантированно, два с шансом 30%. Обычный голем сохраняет свою добычу без гарантированного камня.

В «Снаряжении» появилась мастерская художника. В ней покупаются обычные руны и пробойники за монеты охотника. Цены соответствуют ХМ с учётом ранга и фракции для рун. Каталог использует пороги рун и инкрустации ПСР. Покупка сохраняет кошелёк и запас одной операцией и отклоняет устаревшую ревизию. Сплавление двойной руны не подключено.

Браузерный сценарий нового охотника создаёт героя через меню с нулём монет и без снаряжения. Добыча и баланс поступают через обработчик победы с заданным случайным броском. Затем сценарий закаляет и надевает добытую вещь, перезагружает страницу и проверяет её в следующем бою. Сценарий не симулирует ходы боя и не измеряет среднее число побед до первого улучшения.
