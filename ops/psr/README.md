# Сервер ПСР на Ubuntu
Выкладывать отдельно от статической игры. До подключения почты запускать только проверку PSR API на одноразовых базах GitHub Actions. Не переносить integration.cjs на VPS.

1. Проверить резервные копии PostgreSQL и наличие схем identity_v1 и cloud_v1 из ops/database-v1.sh версии 23e5facd532b798d44df2d4ee436fc1344d7f3ad проекта world-in-pieces. Не выполнять установку повторно без проверки состояния.
2. Создать системного пользователя psr_api без входа. Для локального peer-доступа добавить перед общим правилом в pg_hba.conf строку
   `local wip_auth,wip_psr wip_auth,wip_psr peer map=psr_service`
   и четыре соответствия pg_ident.conf из psr-api.yml. Проверить текущие правила и существующие подключения перед перезагрузкой конфигурации PostgreSQL.
3. В /opt/psr-api под владельцем root положить runtime.cjs и каталог accounts из server/accounts той же версии. Установить Node 24 в /usr/bin/node, зависимости через npm install --ignore-scripts pg@8.13.1 nodemailer@8. Сохранить package-lock.json для последующих сборок.
4. В /etc/psr-api (root, 0700) создать key через openssl rand -hex 32 и smtp с паролем ящика noreply@wipgame.ru. Оба файла root 0600. Ключ сохранять между обновлениями. Секреты не передавать через Git. Установить psr-api.service в /etc/systemd/system, выполнить systemctl daemon-reload и systemctl start psr-api. Запуск проверяет SMTP без отправки писем.
5. До публикации проверить порт 18141 на отсутствие конфликтов и ответ 401 от http://127.0.0.1:18141/api/v1/save без cookie. Только на HTTPS-хосте wiparena.ru направить /api/v1/ на этот адрес без изменения пути, отключить кэш, задать client_max_body_size 3m. Ограничить запросы к /api/v1/request и /api/v1/verify по IP через nginx limit_req. Сохранить прежнюю конфигурацию, проверить nginx -t перед reload.
6. Проверить получение кода и синхронизацию на двух устройствах, затем включить автозапуск службы. Для отката восстановить конфигурацию Nginx, проверить и перечитать её, остановить службу. Базы не удалять.

## ХМ и ПСР
Для обеих игр используйте строку local wip_auth,wip_psr,wip_hm wip_auth,wip_psr,wip_hm peer map=psr_service и все семь соответствий из psr-api.yml вместо варианта для одной игры. Создайте также системного пользователя hm_api. Служба hm-api.service использует тот же каталог и пароль, но отдельную базу wip_hm и 127.0.0.1:18142. Направлять туда только /api/v1/ на wipgame.ru. ПСР остаётся на 18141. До установки служб проверить почту командой sudo node check-mail.cjs из каталога приложения. Пароль вводится локально на VPS через systemd-ask-password. Проверка не отправляет писем. Файл smtp заменяется только при успешной проверке.
