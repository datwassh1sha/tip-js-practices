# ПР9. Создание собственного HTTP API

**Тема:** Создание собственного HTTP API

- ФИО: Шишов Даниил Андреевич
- Группа: ЭФБО-06-25
- Вариант: 7
- Node.js / npm: v24.21.0 / 11.19.0
- Express: 5.1.0

## Цель и результат

Собственный сервер на Node.js и Express повторяет контракт учебного сервера ПР6/ПР8 для операций
чтения: состояние сервиса, категории, список задач с фильтрацией и отдельная задача. Реализованы
проверка параметров списка, единый формат ошибок, поддержка `HEAD` и `OPTIONS`, заголовки CORS.
Сверх минимального объёма добавлен `POST /api/tasks` с проверкой тела (КР3, задание 4).

## Установка и запуск

```bash
npm ci
npm start
```

API: http://127.0.0.1:5505/api. Проверка окружения: `/api/health`.
Другой порт: `npm start -- 5515`.

## Реализация

| Модуль | Ответственность |
|---|---|
| `validation.js` | `parsePositiveId`, `parseFilters`: имена и значения query, `INVALID_QUERY` |
| `task-service.js` | `selectTasks` (объединение условий через И), `findTask` по полю `id` |
| `routes.js` | маршруты, порядок `GET`/`POST` → `all` (405), коды 400/404 |
| `store.js` | копии данных для каждого экземпляра приложения, `nextId`, `createTask` |
| `task-validation.js` | проверка тела POST и чтение JSON с ограничением размера |
| `app.js` | CORS, `Cache-Control: no-store`, ранний ответ на `OPTIONS`, 404 и `errorHandler` |

Особенности:

- `parsePositiveId` отвергает `'01'`, `'4abc'`, `'1.5'`, `'1e2'` и значения вне безопасного
  диапазона: `parseInt` для этого не подходит.
- `parseFilters` сначала проверяет имена параметров (неизвестные и повторяющиеся запрещены),
  затем значения. `Boolean('false') === true`, поэтому допустимые строки сравниваются явно.
  Пустой `q` отличается от отсутствующего параметра.
- `meta.total` — размер выборки, а не всего хранилища; в `meta.filters` возвращается
  нормализованный фильтр.
- 405 регистрируется после маршрутов чтения и создания, иначе перехватил бы их;
  `OPTIONS` обрабатывается в приложении до Router, `HEAD` обслуживается GET-маршрутами.
- Ошибка `URIError` при декодировании `:id` превращается в 400 `INVALID_ID`.

## Контракт

| Метод | Путь | Успех |
|---|---|---|
| GET | `/api/health` | 200 `{ data: { status: 'ok' } }` |
| GET | `/api/categories` | 200 `{ data, meta: { total } }` |
| GET | `/api/tasks?completed=&priority=&categoryId=&q=` | 200 `{ data, meta: { total, filters } }` |
| GET | `/api/tasks/:id` | 200 `{ data }` |
| POST | `/api/tasks` (КР3) | 201 `{ data }` |

Ошибки: 400 `INVALID_QUERY` / `INVALID_ID` / `INVALID_TASK` / `INVALID_JSON`,
404 `TASK_NOT_FOUND` / `ROUTE_NOT_FOUND`, 405 `METHOD_NOT_ALLOWED` с заголовком `Allow`.
Хранилище в памяти процесса: PostgreSQL и операции изменения, кроме демонстрационного POST,
относятся к ПР10.

## Индивидуальный вариант

Вариант 7 — поиск `q = 'провер'`.

| Запрос | Ожидаемые статус и данные | Фактический результат |
|---|---|---|
| `GET /api/tasks?q=ПРОВЕР` | 200, задачи 7 и 16 | 200, id 7 и 16 |
| `GET /api/tasks?q=zzz` | 200, пустой массив | 200, `{"data":[],"meta":{"total":0,…}}` |
| `GET /api/tasks/7` | 200, задача 7 | 200, «Проверить методы массивов» |
| `GET /api/tasks/999` | 404 `TASK_NOT_FOUND` | 404 с `details.id = 999` |
| `GET /api/tasks?q=a&q=b` | 400 `INVALID_QUERY` | 400, «Параметр q указан более одного раза» |
| `GET /api/tasks?sort=id` | 400 `INVALID_QUERY` | 400, «Неизвестный параметр: sort» |

## Автоматические проверки

```text
check:unit: tests 38, pass 38, fail 0
check:api:  tests 51, pass 51, fail 0
check:post: tests 11, pass 11, fail 0
npm test:   tests 100, pass 100, fail 0
```

Исходно наборы падали на заглушках `notImplemented` (501 `NOT_IMPLEMENTED`). Для задания КР3
добавлен маршрут `POST /api/tasks`, поэтому в `checks/api.test.js` ожидание «POST /api/tasks: 405»
заменено на проверку тела: остальные методы по-прежнему получают 405, а список `Allow` содержит POST.

## Ручной протокол

| Сценарий | Запрос | Фактический результат |
|---|---|---|
| health | `GET /api/health` | 200 `{"data":{"status":"ok"}}` |
| категории | `GET /api/categories` | 200, 3 категории |
| список | `GET /api/tasks` | 200, 12 задач |
| фильтр статуса | `GET /api/tasks?completed=true` | 200, 5 задач |
| комбинация | `GET /api/tasks?completed=false&priority=high&categoryId=2` | 200, id 4 и 34 |
| неверный id | `GET /api/tasks/4abc` | 400 `INVALID_ID` |
| HEAD | `HEAD /api/tasks` | 200, заголовки без тела |
| OPTIONS | `OPTIONS /api/tasks` | 204 без тела |
| неизвестный путь | `GET /api/unknown` | 404 `ROUTE_NOT_FOUND` |
| POST без title | `POST /api/tasks` | 400 `INVALID_TASK`, `details.errors.title` |
| POST корректный | `POST /api/tasks` | 201, задача id 35 |

## Вывод

Освоены маршрутизация Express 5, разбор и проверка query-строки, разделение маршрутов, логики и
хранилища, порядок middleware и единый формат ошибок. В следующей работе к серверу добавляются
операции изменения и полноценная интеграция с React-клиентом.
