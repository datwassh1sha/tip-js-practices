# Проверка контейнеризации в этой среде

В учебной среде (Windows, без прав администратора) установить Docker Desktop
не удалось: установщик требует запуск от имени администратора / UAC, а
`wsl.exe` сообщает, что компоненты Windows для Linux не установлены. Поэтому
контейнерные команды (`docker build`, `docker compose up`, `docker compose ps`,
healthcheck контейнера) в этой среде **не выполнены**; отчёт это фиксирует
честно. Ниже — что проверено локально и как воспроизвести контейнерную часть
на машине с Docker.

Проверено локально:

- `npm run quality` — 57 pass, 0 fail, 0 todo, 0 skip; покрытие
  94.93% строк / 89.17% ветвей / 93.59% функций;
- `npm run db:prepare` и `npm run test:db` на отдельной базе `tip_tasks_test`
  (PostgreSQL 18.6, порт 55432);
- `npm start` + `npm run smoke` — `live=ok`, `ready=ready v1.0.0`, 12 задач;
- `GET /health/live` возвращает `200 {"status":"ok"}` и заголовок
  `X-Request-Id`, при этом не обращается к базе;
- `GET /health/ready` возвращает `200 {"status":"ready","version":"1.0.0"}`,
  при отказе базы — `503 {"status":"not_ready","version":"1.0.0"}` без
  SQLSTATE/адреса/пароля;
- SIGINT/SIGTERM: `createShutdown` закрывает сервер и pool, пишет
  `shutdown_started`/`shutdown_completed`, ограничен таймаутом 10 с;
- вариант 7: после начала shutdown readiness сразу `503` (`not_ready`), до
  закрытия HTTP-сервера; liveness остаётся `200`.

На машине с Docker Desktop / Docker Engine:

```bash
docker build --tag tip-pr14:1.0.0 .
docker compose up --build -d
docker compose ps
docker compose logs --tail=50 api
npm run smoke
docker compose restart api      # данные должны сохраниться
docker compose down             # volume postgres_data сохраняется
```

`Dockerfile` — двухэтапный, runtime от пользователя `node`, в образ попадают
только `package.json`, `node_modules` (production) и `src`; `.env`, тесты и
`.git` исключены через `.dockerignore`. Секреты передаются только через
окружение при запуске, не через `ARG`/`ENV` Dockerfile.
