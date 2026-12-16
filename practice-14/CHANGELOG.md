# История изменений

## 1.0.0 — 2026-12-16

Релиз приложения API задач (ПР10–ПР14).

### Добавлено

- Отдельные liveness и readiness endpoints `/health/live` и `/health/ready` с версией релиза.
- Readiness переходит в `503` при недоступной базе и при начале shutdown (вариант 7).
- Структурированные JSON-логи с `requestId`, `durationMs` и скрытием чувствительных полей.
- Заголовок `X-Request-Id`, возвращаемый клиенту и попадающий в лог запроса.
- Корректное завершение по SIGINT/SIGTERM с таймаутом и идемпотентным вызовом.
- Production-образ `Dockerfile` (двухэтапный, пользователь `node`, healthcheck).
- `compose.yaml` с сервисами API и PostgreSQL и named volume.
- Smoke-проверка `npm run smoke`, подготовка БД `npm run db:prepare`.
- CI `.github/workflows/quality.yml` с PostgreSQL service, `release:check` и сборкой образа.
- Расширенный конфиг: `API_HOST`, `NODE_ENV`, `LOG_LEVEL`, `RELEASE_VERSION`; запрет `ENABLE_DEBUG_RESET=true` в production.

### Изменено

- `src/server.js` переведён на logger, health-маршруты и `createShutdown`.
- `src/app.js` подключает `requestLogger` и health-router до `/api`.
- README, OPERATIONS и DEMO заполнены для воспроизводимого запуска.

### Исправлено

- Завершение сервера больше не оставляет необработанный Promise и не висит при ошибке pool.
- Ошибки readiness не раскрывают адрес сервера, SQLSTATE и текст драйвера.
