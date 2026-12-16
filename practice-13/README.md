# Практическая работа № 13 — отчёт

**Тема:** Автоматизированное тестирование и проверка качества

- ФИО: Шишов Даниил Андреевич
- Группа: ЭФБО-06-25
- Вариант: 7
- ОС: Windows 10/11 (10.0.26300)
- Node.js / npm: 24.21.0 / 11.6.2
- Коммит: локальный репозиторий (см. `git log -1 --oneline`)

## Цель и результат

Доработан стартовый проект: реализованы 44 теста трёх уровней (unit, integration
HTTP, database), покрытие ≥ 94 % по всем файлам, проходит quality gate
`format:check + lint + check:markers + test:coverage`, а также `test:db` на отдельной
базе PostgreSQL.

## Карта рисков

| Риск | Уровень теста | Сценарий | Результат |
| --- | --- | --- | --- |
| SQL-инъекция через `id` | unit (query-builders) | `getTask(4)` → `WHERE id = $1`, `values [4]`, не склейка | Пройдено |
| SQL-инъекция через `q` | unit (query-builders) | `escapeLikePattern` экранирует `%`, `_`, `\` | Пройдено |
| Частичный PATCH c `completed: false` | unit (validation/store) | возвращается только переданное поле, false сохраняется | Пройдено |
| Неверный JSON/пустое тело | integration (api) | 400 `INVALID_JSON`, 415 `UNSUPPORTED_MEDIA_TYPE`, данные не изменены | Пройдено |
| Неизвестное поле и несуществующая категория | integration (api) | 400 `VALIDATION_ERROR` с `details` | Пройдено |
| Транзакционный откат reset | unit (store) | ошибка на 3-м запросе → `ROLLBACK`, `release()` | Пройдено |
| Утечка сведений БД в ответ | unit (variant) | SQLSTATE 42P01 → 500 `INTERNAL_ERROR` без текста ошибки; 23503/23514 → 400 без detail | Пройдено |
| Гонка удаления между `requireTask` и PATCH | integration (api) | 404 `TASK_NOT_FOUND` | Пройдено |
| CORS/405 | integration (api) | 405 с `Allow`, `OPTIONS` с CORS-заголовками | Пройдено |
| Отказ БД / health | integration (api) | 503 `NOT_READY`, health не раскрывает стек | Пройдено |

## Реализованные тесты

| Файл | Число тестов | Назначение |
| --- | ---: | --- |
| `tests/unit/config.test.js` | 5 | разбор переменных окружения, валидация `API_PORT` и `DATABASE_URL` |
| `tests/unit/validation.test.js` | 11 | `validateTaskInput`, `parseTaskId`, `parseListQuery`, `validateQueryFilters` |
| `tests/unit/query-builders.test.js` | 8 | `buildListTasksQuery`, `buildGetTaskQuery`, `buildCreateTaskQuery`, `buildUpdateTaskQuery`, `buildDeleteTaskQuery`, `escapeLikePattern` |
| `tests/unit/store.test.js` | 7 | CRUD, конфликт, rollback транзакции reset на scripted pool |
| `tests/unit/variant.test.js` | 3 | вариантные правила: скрытие detail PostgreSQL в 400/500 |
| `tests/integration/api.test.js` | 10 | HTTP-контракт: фильтры, 404/405/OPTIONS, JSON, гонка, health |
| `tests/database/postgres.test.js` | 1 | полный CRUD на реальной PostgreSQL `tip_tasks_test` |

Итого в `tests/unit` + `tests/integration` — 44 теста (`npm run test:coverage` без БД),
`tests/database/postgres.test.js` — 1 тест (`npm run test:db` с `.env`); если запускать все файлы
вместе — 45. В `quality` входит только локальная часть (44 pass).

## Изоляция и тестовые двойники

- `fake store` — объект с методами store в памяти: HTTP-тесты не обращаются к
  PostgreSQL; можно вернуть ошибку и проверить 503/500.
- `scripted pool` — pool, отдающий заранее заданные ответы/ошибки: проверяет, какой
  SQL и `values` реально отправлены (параметризация, rollback).
- HTTP-сервер поднимается на порту `0` (свободный порт), в `finally` закрывается
  `server.close()` и слушатели.
- DB-тест использует отдельную базу `tip_tasks_test`; перед и после — `store.reset()`,
  пул закрывается в `finally`, поэтому данные не зависят от прошлых прогонов.
- Таймеры и процессы: сервер и pool освобождаются даже при ошибке.

## Покрытие

```bash
npm run test:coverage
```

| Метрика | Порог | Фактическое значение |
| --- | ---: | ---: |
| Строки | 85% | 97.62% |
| Функции | 85% | 95.65% |
| Ветви | 75% | 94.55% |
| Тесты | — | 44 pass, 0 fail, 0 skip, 0 todo |

Непокрытые строки: `app.js` 7–8 (ветка запуска не в тесте), `errors.js` 32–33
(ветка повтора запроса), `routes.js` 17–18/23–24/55–56 (редкие ветки валидации и
сброса), `store.js` 22–24, `task-validation.js` 20–21. 100 % не является
самостоятельной целью: важно покрытие рисков, а не число процентов.

## Статический анализ и форматирование

```bash
npm run format:check
npm run lint
npm run check:markers
```

- Prettier: `format:check` — без замечаний (перед этим `npm run format`).
- ESLint: 0 ошибок, 0 предупреждений (правило `curly`, `eqeqeq`, `no-unused-vars`).
- only/skip/todo: 0 (`check:markers`).
- Исправленные нарушения: `let ready =` вместо присваивания в ветке
  (no-useless-assignment) в health-коде; неиспользуемый импорт в тесте; `Object.hasOwn`
  вместо прямого доступа к свойству в проверке валидации; предикат проверки ошибок
  `validateTaskInput` приведён к проверке status/code (у необъектного входа нет `details`).

## Общий quality gate

```bash
npm run quality
npm run test:db
```

- `quality`: `format:check` + `lint` + `check:markers` + `test:coverage` — успешно;
- `test:db`: 1 pass (реальная PostgreSQL `tip_tasks_test`);
- число локальных тестов: 44 в `quality`, 1 в `test:db`;
- длительность: около 1.3 с (`quality`), около 0.6 с (`test:db`).

![Quality gate ПР13](screenshots/pr13-quality.png)

## Индивидуальный вариант

Вариант 7 — скрытие подробностей ошибок PostgreSQL. Красный тест вначале не проходил:
`errorHandler` отдавал `details.detail` с текстом `relation "missing" does not exist`.
Причина — не было маппинга SQLSTATE → HTTP-код. Исправление: в `errorHandler`
`42P01` → 500 `INTERNAL_ERROR` с общим сообщением, `23503` (FK) и `23514` (CHECK) →
400 `VALIDATION_ERROR` без detail. Повторный прогон: 3 вариантных теста зелёные
(`variant.test.js`), общий `quality` — 44 pass.

## Исправленный дефект

Симптом: в исходном `errorHandler` детали PostgreSQL (`detail`) попадали в JSON
400-ответа (`23503`, `23514`). Минимально воспроизводящий тест — `tests/unit/variant.test.js`:
SQLSTATE 23503/23514 должны давать 400 без `detail`, а 42P01 — 500 без текста ошибки.
Причина: ветка маппинга SQLSTATE отсутствовала. Исправление: в `errorHandler` добавлены
правила 42P01 → 500 `INTERNAL_ERROR`, 23503/23514 → 400 `VALIDATION_ERROR` без detail.
Регрессионный прогон: 3 теста `variant.test.js` pass, `quality` — 44 pass; mutation check
(замена тела `escapeLikePattern` на `return value`) дал 1 упавший тест, после возврата — снова 33 pass (unit).

## Контрольные вопросы

1. Unit проверяет функцию изолированно; integration — взаимодействие слоёв;
   database — реальную СУБД.
2. Тестовые двойники заменяют БД/сеть, чтобы тесты были быстрыми и без побочных эффектов.
3. Scripted pool фиксирует точный текст SQL и `values`, проверяя параметризацию.
4. HTTP-тесты поднимают приложение на порту 0, чтобы не конфликтовать с реальными процессами.
5. `finally` гарантирует закрытие сервера, пула и освобождение ресурсов при ошибке.
6. Отдельная БД для DB-тестов защищает рабочие данные от `reset()`.
7. Покрытие 100 % не гарантирует отсутствие ошибок: ветки логики могут не проверяться.
8. `only/skip/todo` в тестах скрывают незапущенные проверки — лучше запретить.
9. ESLint ловит типовые ошибки (неиспользуемые переменные, `==`), Prettier — форматирование.
10. Quality gate объединяет стиль, статику, маркеры и тесты в одну команду.

## Вывод

Набор тестов закрывает ключевые риски: параметризацию SQL, частичное обновление,
ошибки JSON, откат транзакции, утечку сведений БД в 400/500. `quality` (44 pass)
и `test:db` (1 pass) зелёные, покрытие 97.62/94.55/95.65. За пределами набора
остаются: юзабилити в браузере, нагрузка/производительность, реальный Docker и CI
(не выполнялись в среде).

## Чек-лист сдачи

- [x] `npm run quality` — 44 pass, 0 fail, покрытие выше порогов.
- [x] `npm run test:db` — 1 pass на `tip_tasks_test` (нужен `.env`).
- [x] `format:check`, `lint`, `check:markers` — без замечаний.
- [x] Вариантные тесты `tests/unit/variant.test.js` — 3 pass.
- [x] Отчёт заполнен, скриншот `screenshots/pr13-quality.png`.
