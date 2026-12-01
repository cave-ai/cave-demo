#!/usr/bin/env bash
# Bring up the local Cave stack used for recording (idempotent).
set -uo pipefail
R="${CAVE_REPO:?Set CAVE_REPO to your cave-monorepo checkout}"; mkdir -p /tmp/cave-logs; cd $R
[ -d node_modules ] || bun install >/dev/null 2>&1
command -v agent-browser >/dev/null || npm i -g agent-browser@0.45.0 >/dev/null 2>&1
touch .env
if ! docker info >/dev/null 2>&1; then (nohup dockerd >/tmp/cave-logs/dockerd.log 2>&1 &); for i in $(seq 20); do docker info >/dev/null 2>&1 && break; sleep 1; done; fi
docker image inspect postgres:18-alpine >/dev/null 2>&1 || docker pull postgres:18-alpine >/dev/null
if ! docker image inspect docker.io/electricsql/electric:latest >/dev/null 2>&1; then docker pull mirror.gcr.io/electricsql/electric:latest >/dev/null && docker tag mirror.gcr.io/electricsql/electric:latest docker.io/electricsql/electric:latest; fi
docker volume create dev_postgres_data >/dev/null; docker volume create dev_redis_data >/dev/null
docker compose -p cave -f infrastructure/local/docker-compose.yml up -d --no-recreate postgres electric 2>&1 | tail -2
DB=postgresql://postgres:postgres@127.0.0.1:5432/cave
DATABASE_URL=$DB bun --env-file=.env run --cwd packages/server-database db:push 2>&1 | tail -1
pgrep -f "emulate.*github" >/dev/null || (nohup bunx emulate@0.8.0 start --service github --port 4000 --seed infrastructure/local/emulate.config.yaml >/tmp/cave-logs/github.log 2>&1 &)
bunx portless proxy start 2>&1 | tail -1; bunx portless alias api.cave-effect 3101 >/dev/null 2>&1; bunx portless alias cave-effect 5191 >/dev/null 2>&1
ORIG="https://cave-effect.localhost,https://api.cave-effect.localhost,http://127.0.0.1:5191,http://127.0.0.1:3101,http://127.0.0.1:4000"
pgrep -f "src/main.ts" >/dev/null || (cd server/core-effect && HOST=127.0.0.1 BETTER_AUTH_TRUSTED_ORIGINS="$ORIG" BETTER_AUTH_URL=https://api.cave-effect.localhost BETTER_AUTH_SECRET=local-dev-demo-secret-0123456789abcdef GITHUB_CLIENT_ID=Ov23liZ4Bt0tc6qIiSuH GITHUB_CLIENT_SECRET=cave-github-emulator-dev-secret GITHUB_EMULATOR_URL=http://127.0.0.1:4000 GOOGLE_CLIENT_ID=cave-google-emulator-client GOOGLE_CLIENT_SECRET=cave-google-emulator-dev-secret GOOGLE_EMULATOR_URL=http://127.0.0.1:15001 DATABASE_URL=$DB ELECTRIC_URL=http://127.0.0.1:3001 PORT=3101 SECRETS_ENCRYPTION_KEY=local-dev-secret-key-demo VAPID_PRIVATE_KEY=cyw20SVDENDBAd4Pn6DxUOnuxMXU13bDJ5XPTSeV1yg VAPID_PUBLIC_KEY=BFBNNW4-yJQsPs0PL8GQWhdGcEjBFqGeX5f5VCO5QlY61iLPhkBmD0N1atFhdBLglO57RMf77LoWXs8aTVD9RMo VAPID_SUBJECT=mailto:dev@getcave.ai INTERNAL_ADMIN_EMAILS=kevin@getcave.ai nohup bun --env-file=../../.env src/main.ts >/tmp/cave-logs/api.log 2>&1 &)
pgrep -f "vite dev" >/dev/null || (cd client/browser-effect && VITE_CORE_EFFECT_API_URL=https://api.cave-effect.localhost VITE_CORE_EFFECT_PROXY_TARGET=http://127.0.0.1:3101 PORT=5191 nohup bun run dev >/tmp/cave-logs/app.log 2>&1 &)
sleep 10
curl -sk -m 5 -o /dev/null -w "api %{http_code}\n" https://api.cave-effect.localhost/ready --resolve api.cave-effect.localhost:443:127.0.0.1
curl -sk -m 5 -o /dev/null -w "app %{http_code}\n" https://cave-effect.localhost/login --resolve cave-effect.localhost:443:127.0.0.1
docker exec cave-postgres psql -U postgres -d cave -tAc 'select name from "user"' | tr '\n' ' '
