#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
test "$(id -u)" = 0 || { echo 'Run with sudo'; exit 1; }
node_bin=$(command -v node)
"$node_bin" -e "if(+process.versions.node.split('.')[0]<24)throw Error('Node 24 required');require('pg');require('nodemailer');require('./runtime.cjs')"
for id in psr hm; do
  for db in wip_auth wip_$id; do
    table=cloud_v1.saves
    if [[ $db = wip_auth ]]; then table=identity_v1.accounts; fi
    runuser -u "${id}_api" -- psql -X -w -U "$db" -d "$db" -h /var/run/postgresql -v ON_ERROR_STOP=1 -c "SELECT 1 FROM $table LIMIT 0" >/dev/null
    echo "$id $db OK"
  done
done
for port in 18141 18142; do
  sockets=$(ss -H -ltn "sport = :$port")
  [[ -z $sockets ]] || { echo "Port $port in use"; exit 1; }
done
echo 'API preflight OK. No changes made.'
