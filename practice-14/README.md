# Практическая работа № 14 — отчёт

**Тема:** Подготовка релиза и итоговая демонстрация приложения

- ФИО: Шишов Даниил Андреевич
- Группа: ЭФБО-06-25
- Вариант: 7
- ОС: Windows 10/11 (10.0.26300), Node.js 24.21.0, npm 11.6.2
- Docker: не установлен (нет прав администратора; WSL не установлен) — контейнерная часть не выполнена, см. «Контейнеризация»
- Релизный коммит: см. `git log -1 --oneline` (локальный репозиторий)
- Тег: `v1.0.0`

## Итоговый результат

Подготовлена релизная версия **1.0.0** API задач (ПР10–ПР12): CRUD задач и
категорий с фильтрами, валидацией и безопасными ошибками; PostgreSQL-store;
liveness/readiness; структурированные JSON-логи с `X-Request-Id`; корректное
завершение по SIGINT/SIGTERM; smoke-проверка; готовые `Dockerfile`,
`compose.yaml` и CI workflow. Пользовательские сценарии: создание, чтение,
фильтрация, изменение, удаление задач; проверка состояния процесса; повторный
запуск с сохранением данных в volume PostgreSQL (в Docker).

## Состав релиза

| Компонент   | Версия или образ                                                      | Назначение                       |
| ----------- | --------------------------------------------------------------------- | -------------------------------- |
| Node.js     | 24.21.0                                                               | API runtime (engines `>=24 <25`) |
| PostgreSQL  | 18.6 локально; `postgres:17-alpine` в Compose                         | постоянное хранение              |
| Приложение  | `tip-pr14:1.0.0`, версия в `package.json` 1.0.0                       | итоговая версия API              |
| Зависимости | `express@5.1.0`, `pg@8.23.0`; dev: `eslint@10.11.0`, `prettier@3.9.8` | runtime и качество кода          |

## Конфигурация и секреты

Переменные (`.env.example` не содержит рабочих секретов):

| Переменная                                            | По умолчанию                | Ограничение                                                      |
| ----------------------------------------------------- | --------------------------- | ---------------------------------------------------------------- |
| `API_HOST`                                            | `127.0.0.1`                 | непустая строка без пробелов, ≤255                               |
| `API_PORT`                                            | `5505`                      | целое 1024–65535                                                 |
| `DATABASE_URL`                                        | нет (обязательна)           | непустая строка; в `.env`, не в Git                              |
| `ENABLE_DEBUG_RESET`                                  | `false`                     | только `true`/`false`; `true` запрещён при `NODE_ENV=production` |
| `NODE_ENV`                                            | `development`               | `development`, `test`, `production`                              |
| `LOG_LEVEL`                                           | `info`                      | `debug`, `info`, `warn`, `error`                                 |
| `RELEASE_VERSION`                                     | `0.0.0-local`               | 1–64 символа: буквы, цифры, `. _ -`                              |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `tip_tasks` / `tip_app` / — | только для Compose                                               |

Development: `ENABLE_DEBUG_RESET=true` допустим (маршрут `/api/debug/reset`),
подробный `LOG_LEVEL=debug`. Production: `ENABLE_DEBUG_RESET=true` приводит к
отказу запуска (проверено тестом), `API_HOST=0.0.0.0` в контейнере, лог — JSON.
`.env` в `.gitignore`; в CI — одноразовый пароль только для service container.

## Наблюдаемость и жизненный цикл

- liveness: `GET /health/live` → `200 {"status":"ok"}`, не обращается к PostgreSQL;
  возвращает `X-Request-Id`.
- readiness: `GET /health/ready` → `200 {"status":"ready","version":"1.0.0"}`;
  при `store.ping() != true` или после начала shutdown → `503 {"status":"not_ready","version":"1.0.0"}`
  без SQLSTATE, адреса, логина и текста драйвера.
- request id: `randomUUID()` на каждый запрос, заголовок `X-Request-Id`, поле
  `requestId` в логе; в JSON-записи есть `method`, `path` (без query string),
  `status`, `durationMs`, `timestamp`, `level`, `event`.
- уровни логов и редактирование секретов: `debug < info < warn < error`;
  события ниже уровня не пишутся; ключи `password`, `authorization`, `cookie`,
  `connectionString` скрываются как `[REDACTED]` на любой вложенности
  (регистр не важен); тело запроса и объект ошибки не логируются.
- SIGINT / SIGTERM: `createShutdown` прекращает приём, ждёт активные запросы,
  закрывает pool, пишет `shutdown_started`/`shutdown_completed`; повторный вызов
  возвращает тот же Promise; предел — 10 с (`timeoutMs`), по таймауту —
  `shutdown_failed` и `process.exitCode = 1`. Вариант 7: readiness переходит в
  `not_ready` до закрытия сервера.

## Контейнеризация

```bash
docker compose config
docker compose up --build -d
docker compose ps
npm run smoke
docker compose logs --tail=50 api
docker compose down
```

**Фактический результат:** Docker Desktop установить не удалось — установщик
требует UAC/администратора (журнал: `RelaunchAsAdmin`, «Операция была отменена
пользователем»), а `wsl.exe` сообщает, что компоненты Windows для Linux не
установлены. Поэтому `docker build`, `docker compose up/ps/logs`,
healthcheck контейнера и `docker compose restart api` **не выполнены** —
контейнерная часть не подтверждена реальным запуском.

Проверено локально вместо контейнеров (см. `docs/COMPOSE-NOTE.md`):
`npm run quality` (58 pass), `npm run db:prepare` + `npm run test:db` на
отдельной базе, `npm start` + `npm run smoke` (`live=ok`, `ready=ready v1.0.0`,
12 задач), `GET /health/live` с `X-Request-Id`, `GET /health/ready`.

## Автоматические проверки

```bash
npm run quality
npm run release:check
```

| Проверка      | Локально                                                                      | CI                             | Доказательство                                |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------- |
| Format + lint | пройдено (0 замечаний)                                                        | не выполнялся (нет push/CI)    | `npm run quality`: `format:check`, `eslint .` |
| Unit + HTTP   | 58 pass, 0 fail, 0 todo                                                       | не выполнялся                  | таблица ниже                                  |
| Покрытие      | 94.93% строк / 89.17% ветвей / 93.59% функций (пороги 85/75/85)               | —                              | отчёт `test:coverage`                         |
| PostgreSQL    | 1 pass (`test:db`, `db:prepare` на `tip_tasks_test`)                          | —                              | `npm run test:db`                             |
| Docker image  | подготовлено (Dockerfile + compose), сборка не выполнялась: Docker недоступен | workflow описан, не запускался | `Dockerfile` в исходниках                     |

![Quality gate ПР14](screenshots/pr14-quality.png)

![Health и JSON-лог](screenshots/pr14-health-log.png)

Распределение тестов: `tests/unit` — config/release-config, validation,
query-builders, store, logger, lifecycle; `tests/integration` — api, health,
variant; `tests/database` — postgres. Всего 58 выполненных тестов, маркеры
`only/skip/todo` отсутствуют (`npm run check:markers`).

## Smoke-проверка

Команда `npm run smoke` на запущенном `npm start` (порт 5505):
`Smoke-проверка http://127.0.0.1:5505 завершена успешно: live=ok, ready=ready v1.0.0, tasks=12, requestId=a96cbbd7-1a81-4a9a-a6ce-2b6f0926502b, 612 мс.`
Проверяются `/health/live`, `/health/ready` и `/api/tasks`. В starter
`tools/smoke.mjs` запрашивал `/api/tasks?limit=1`, но API ПР12 такой параметр
не принимает — smoke исправлен на `GET /api/tasks` без параметров.

## Индивидуальный вариант

**Вариант 7 — readiness переходит в `503` с начала shutdown, до закрытия
HTTP-сервера.** Реализация: `createApp({ isShuttingDown })` → `createHealthRouter`
проверяет флаг до `store.ping()` и отвечает `503 not_ready`; `src/server.js`
поднимает флаг в обработчиках SIGINT/SIGTERM до вызова `createShutdown`.
Тесты `tests/integration/variant.test.js`: readiness `503` после начала
shutdown при доступной базе; readiness не вызывает `ping` после начала
shutdown; liveness остаётся `200` и не обращается к базе. Ограничение: флаг
устанавливается только внутри процесса; отдельно стоящий балансировщик узнаёт
о shutdown лишь по ответу readiness.

## Репетиция демонстрации

- фактическая длительность: ≈ 7 минут (без показа контейнеров, см. ниже);
- замеченные риски: показ `docker compose config` раскрывает пароль; сборка
  образа на чистой машине может занять дольше 1 минуты; `wsl`/Docker
  недоступны в учебной среде;
- запасной сценарий: сохранённые выводы `npm run quality`, `npm run smoke`,
  локальный `npm start` и `curl`-команды (см. `docs/DEMO.md`).

## Известные ограничения

- Контейнерная часть (build/compose/healthcheck/restart) в этой среде не
  проверена: Docker Desktop не устанавливается без администратора, WSL не
  установлен.
- GitHub Actions workflow не запускался (репозиторий локальный, push не
  выполнялся).
- Нет аутентификации, TLS, домена, внешнего мониторинга, ограничения размера
  тела через переменную, порога медленных запросов (не входит в вариант 7).
- DB-тест и `db:prepare` создают/пересоздают таблицы — применять только к
  отдельной тестовой базе.

## Контрольные вопросы

1. Release candidate — замороженное проверенное состояние с полным набором
   тестов и документов; произвольное состояние ветки может не проходить gate.
2. `package-lock.json` фиксирует точные версии всех транзитивных зависимостей.
3. Liveness отвечает за жизнь процесса; отказ БД не означает зависания, а
   перезапуск API не восстановит БД.
4. Readiness отдаёт 503, когда `store.ping()` не прошёл или процесс начал
   shutdown и не готов принимать прикладные запросы.
5. Клиент может указать request id в обращении к поддержке, а лог — связать все
   события одного запроса.
6. Query string и тело содержат пользовательские данные (поиск, токены,
   пароли); без фильтрации они попадают в логи.
7. После регистрации обработчика SIGTERM Node.js не завершается сам —
   приложение обязано закрыть ресурсы и выставить `exitCode`.
8. Идемпотентность исключает двойное закрытие; таймаут не даёт «зависнуть»
   при активном запросе или pool.
9. Слои образа сохраняют `ARG`/`ENV`, команды и файлы; секрет через Dockerfile
   останется в истории образа.
10. Healthcheck проверяет конкретный контейнер внутри Docker и не заменяет
    интеграционный тест HTTP-контракта в Node.js.
11. Одна команда `quality` даёт одинаковый набор проверок локально и в CI,
    расхождение классов ошибок исключено.
12. Покрытие измеряет выполнение кода, а не соответствие требованиям.
13. Named volume хранит данные PostgreSQL между перезапусками; `down -v`
    удаляет и контейнеры, и volume, и данные.
14. Опубликованный тег — неизменяемая точка выпуска; исправление выпускается
    новым тегом версии.
15. Воспроизводимость подтверждают: исходники + lock-файл, конфигурация
    окружения, тесты/gate, smoke и наблюдаемое поведение endpoints.

## Вывод

Релиз 1.0.0 воспроизводим: код и lock-файл в репозитории, конфигурация задаётся
переменными окружения без секретов в Git, `npm run quality` зелёный (58 pass,
покрытие выше порогов), DB-тест и smoke проходят, liveness/readiness/логи/
shutdown подтверждены тестами и реальными запросами. Контейнерная часть и CI
подготовлены, но в этой среде не выполнялись (Docker недоступен, push не
выполнялся) — это зафиксировано в отчёте.
