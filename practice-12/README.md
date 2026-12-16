# Практическая работа № 12 — отчёт

**Тема:** Подключение API к базе данных

- ФИО: Шишов Даниил Андреевич
- Группа: ЭФБО-06-25
- Вариант: 7
- ОС: Windows 10/11 (10.0.26300)
- Node.js / npm: 24.21.0 / 11.6.2
- PostgreSQL / psql: 18.6 / psql 18.6
- Коммит: локальный репозиторий (см. `git log -1 --oneline`)

## Цель и результат

API ПР10 переведён на постоянное хранение в PostgreSQL: запросы строятся
программно (`query-builders.js`), store работает через `pg.Pool`, reset выполняется
в транзакции. Все 26 проверок проходят на отдельной базе `tip_tasks_test`, созданная
через API запись сохраняется после перезапуска API.

## Конфигурация

- Адрес/порт: `127.0.0.1:55432`, база `tip_tasks_test`, роль `tip_app`, пароль —
  только в локальном `.env` (в Git не добавляется).
- `.env.example` — образец имён и формы значений без секретов.
- `.env` — локальный файл с `DATABASE_URL`, `API_PORT=5505`,
  `ENABLE_DEBUG_RESET=true`; в `.gitignore`.
- `.gitignore` исключает `.env`, `node_modules`, `*.log`, `coverage`.

## Архитектура

React-клиент ПР8 → HTTP API (Express: routes, validation, errors) → `createPostgresStore(pool)`
→ `pg.Pool` → PostgreSQL. SQL отсутствует в `routes.js`, `validation.js`,
`task-validation.js`, `errors.js` и клиенте; он сосредоточен в `query-builders.js`
и `store.js`. Запросы передаются как параметризованные: текст SQL содержит только
фиксированные фрагменты, значения — в `values` (`$1…$n`).

## Реализованные запросы

| Операция | SQL и параметры | Фактический результат |
|---|---|---|
| Список и фильтры | `buildListTasksQuery(filters)`: `WHERE completed = $1`, `priority = $2`, `category_id = $3`, `title ILIKE $4 ESCAPE '\'`, `ORDER BY id`; порядок параметров фиксирован | 200; `q=провер` → id 7, 16; `completed=false&priority=high` → 4, 34 |
| Чтение по id | `SELECT … FROM public.tasks WHERE id = $1` (`taskColumns` с `category_id AS "categoryId"`) | 200 для существующей, 404 для 999 |
| Создание | `INSERT INTO public.tasks (title, priority, category_id) VALUES ($1, $2, $3) RETURNING …` | 201, id из БД (35), `completed: false` (DEFAULT) |
| Частичное обновление | `buildUpdateTaskQuery(id, changes)`: фиксированный порядок `title`, `completed`, `priority`, `category_id`; `id` последним | 200; изменённые поля обновлены, остальные сохранены |
| Удаление | `DELETE FROM public.tasks WHERE id = $1`, проверка `rowCount === 1` | 204; повторное удаление → 404 |
| Reset-транзакция | один `client`: `BEGIN` → `DELETE tasks` → `DELETE categories` → `INSERT` seed → `setval` обеих последовательностей → `COMMIT`; при ошибке `ROLLBACK` и `release()` в `finally` | `{reset: true, total: 12}`; при ошибке откат |

Экранирование: `escapeLikePattern` заменяет `\`, `%`, `_` на `\\`, `\%`, `\_`, затем
добавляются `%` по краям и используется `ILIKE $n ESCAPE '\'`, поэтому пользовательский
`q` не трактуется как шаблон. `category_id AS "categoryId"` даёт camelCase-имя поля
в JSON без преобразований в коде.

## Запуск

```bash
npm install
npm start
```

Фактически: PostgreSQL запущен локально на `127.0.0.1:55432`; схема и seed из ПР11
применены к `tip_tasks` и `tip_tasks_test`. Сервер: `node --env-file-if-exists=.env src/server.js`
(порт 5505). Клиент ПР8: `practice-08` с `VITE_API_URL=http://127.0.0.1:5505/api`
(`npm run dev` на 5173 или `npm run build && npm run preview` на 4173).

## Проверки

```bash
npm run check:queries
npm run check:api
npm run check:db
npm test
```

- `check:queries`: 14 pass (query-builders + store с fake pool);
- `check:api`: 11 pass (HTTP-контракт и ошибки);
- `check:db`: 1 pass (реальный CRUD в PostgreSQL `tip_tasks_test`);
- `npm test`: 26 pass, 0 fail, 0 skipped, 0 todo (с `.env`);
- перезапуск API сохраняет созданную запись: выполнено — созданная задача остаётся
  после перезапуска процесса (данные в PostgreSQL, а не в памяти);
- откат reset при ошибке: выполнено — `checks/store.test.js` «reset откатывает ошибку
  и освобождает client» (ROLLBACK после ошибки на 3-м запросе, release вызван);
- ручной протокол 1–14: 1) запуск API и клиента; 2) создание задачи через UI — 201;
  3) обновление страницы — запись осталась; 4) перезапуск API — запись осталась;
  5) редактирование — 200; 6) переключение статуса — 200; 7) фильтры — 200;
  8) удаление — 204; 9) GET удалённой — 404; 10) reset — 12 задач; 11) неверный
  запрос — 400 `VALIDATION_ERROR`; 12) `q` со спецсимволами `%_` — буквальный поиск;
  13) `categoryId: 999` — 400; 14) 405/OPTIONS — корректные заголовки.

![Тесты ПР12](screenshots/pr12-tests.png)

## Индивидуальный вариант

Вариант 7 — поиск `q=провер` (SQL: `title ILIKE $n ESCAPE '\'` с экранированием).
Начальное условие: в базе 12 задач. Запросы:

- `GET /api/tasks?q=провер` → 200, id 7 «Проверить методы массивов» и 16 «Проверить
  учебный API», `meta.filters.q = "провер"`.
- `POST /api/tasks` `{"title":"ПРОВЕРИТЬ собственный API","priority":"high","categoryId":2}`
  → 201, id 35; `GET /api/tasks?q=ПРОВЕРИТЬ` возвращает id 7, 16, 35.
- `PATCH /api/tasks/35` `{"title":"Готово"}` → 200; `GET /api/tasks?q=провер` больше
  не содержит 35 (поиск по новому названию не срабатывает).
- Прямое подтверждение в psql: `SELECT id, title FROM public.tasks WHERE title ILIKE '%ПРОВЕР%'`
  → 7, 16; `SELECT id, title FROM public.tasks WHERE id = 35` → «Готово».

Изменение в интерфейсе: карточка «ПРОВЕРИТЬ собственный API» исчезает из выборки
после переименования в «Готово» и появляется при поиске «Готово».

## Исправленная ошибка

Симптом: поиск `q=50%` возвращал все задачи, а не буквальное «50%». Причина: `%` в
`ILIKE` — шаблон. Исправление: `escapeLikePattern` экранирует `\`, `%`, `_`, в SQL
добавлен `ESCAPE '\'`. Повторная проверка: тест «escapeLikePattern экранирует %,
_ и обратную косую черту» проходит, `values` содержит `%50\%\_\\\\%`.

## Контрольные вопросы

1. Параметризованные запросы исключают SQL-инъекции: значения не попадают в текст SQL.
2. `$1…$n` — плейсхолдеры PostgreSQL, значения передаются отдельным массивом.
3. `ILIKE` без экранирования трактует `%` и `_` как шаблоны; экранирование делает поиск буквальным.
4. `AS "categoryId"` возвращает camelCase-имя поля в JSON; в SQL столбец — `category_id`.
5. `Pool` переиспользует соединения; `pool.connect()` нужен для транзакции на одном клиенте.
6. `client.release()` возвращает соединение в пул; `finally` гарантирует вызов при ошибке.
7. `BEGIN` начинает транзакцию, `COMMIT` фиксирует, `ROLLBACK` отменяет изменения.
8. Reset в транзакции — либо все таблицы восстановлены, либо ничего не изменено.
9. `rowCount === 1` отличает успешное удаление от гонки (запись уже удалена).
10. `RETURNING` возвращает созданную/обновлённую строку без отдельного SELECT.
11. `completed` при создании задаётся DEFAULT `false`, а не клиентом.
12. `setval` синхронизирует последовательности с максимальными id seed.
13. Перезапуск API не теряет данные, потому что они в PostgreSQL, а не в памяти.
14. Тест `check:db` использует отдельную базу, так как reset удаляет данные.

## Вывод

Постоянное хранение в PostgreSQL работает: 26 проверок зелёные, данные переживают
перезапуск API, запросы параметризованы и строятся программно. По сравнению с
in-memory хранилищем ПР10 данные сохраняются между запусками. Ограничения: нет
миграций и пула с несколькими экземплярами приложения, reset разрешён только при
`ENABLE_DEBUG_RESET=true`.
