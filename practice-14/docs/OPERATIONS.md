# Эксплуатационная памятка

## Запуск

Локально (Node.js 24):

```bash
npm ci
Copy-Item .env.example .env   # указать DATABASE_URL и пароль
npm run db:prepare
npm start
```

В Docker Compose (API + PostgreSQL):

```bash
docker compose up --build -d
docker compose ps
```

API слушает `http://127.0.0.1:5505`. В контейнере `API_HOST=0.0.0.0`, порт
пробрасывается через `API_PORT`. `DATABASE_URL` и `POSTGRES_PASSWORD` задаются
в `.env` и не коммитятся.

## Проверка состояния

```bash
curl -s http://127.0.0.1:5505/health/live
# {"status":"ok"}

curl -s http://127.0.0.1:5505/health/ready
# {"status":"ready","version":"1.0.0"}

npm run smoke
```

`/health/live` не обращается к базе: его `200` означает, что процесс принимает
HTTP. `/health/ready` возвращает `503` с телом `{"status":"not_ready","version":...}`,
если `store.ping()` не прошёл или процесс начал shutdown.

## Остановка

- Локально: `Ctrl+C` (SIGINT) — сервер перестаёт принимать запросы, дожидается
  активных, закрывает пул PostgreSQL и пишет событие `shutdown_completed`.
- В контейнере: `docker compose stop api` или `docker compose down`.
- Предел операции — 10 секунд (`createShutdown`), после чего точка входа
  выставляет `process.exitCode = 1` и пишет `shutdown_error`.
- `docker compose down` сохраняет named volume `postgres_data`; `docker compose down -v`
  удаляет данные базы — применять только к осознанно выбранному учебному проекту.

## Резервирование и восстановление

Учебная база:

```bash
# Дамп (пароль берётся из .env, в команду не вписывается)
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > backup.dump

# Восстановление в чистый volume
docker compose down -v
docker compose up -d db
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < backup.dump
```

Файл дампа содержит данные и не должен попадать в Git (`*.dump` в `.gitignore`
добавлять при необходимости).

## Диагностика

| Симптом                              | Проверка                                                 | Безопасное действие                                            |
| ------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------- |
| `502`/`connection refused` на 5505   | `docker compose ps`, `docker compose logs --tail=50 api` | дождаться `healthy`, проверить порт и `API_HOST`               |
| `/health/ready` возвращает 503       | `docker compose ps db`, `docker compose logs db`         | проверить пароль и `DATABASE_URL` в `.env`, перезапустить `db` |
| `/health/live` возвращает 503/ошибку | `docker compose logs --tail=50 api`                      | контейнер не отвечает — перезапустить `api`                    |
| `EADDRINUSE` при старте              | занят порт из `API_PORT`                                 | сменить порт в `.env`, не убивать чужой процесс                |
| API отвечает 400 на создание         | `curl -s ... /api/tasks` с телом, ответ `details`        | исправить тело запроса; детали ошибок БД в ответ не попадают   |
| Тесты DB падают «connection refused» | `docker compose ps db`, `pg_isready`                     | поднять `db`, проверить `DATABASE_URL`                         |

## Известные ограничения

- Нет аутентификации и ролей: API открыт для учебного использования.
- Нет TLS, домена и внешнего балансировщика.
- CI использует одноразовый PostgreSQL service; публичный облачный деплой не
  настраивался.
- Настроек порога медленных запросов и ограничения размера тела через
  переменные окружения нет (вариант 7 — только readiness на shutdown).
- В production `ENABLE_DEBUG_RESET=true` запрещён конфигурацией.
