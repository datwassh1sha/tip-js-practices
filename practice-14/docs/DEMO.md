# Сценарий итоговой демонстрации

## Паспорт

- Коммит: (см. `git log -1 --oneline`)
- Тег: `v1.0.0`
- Версия: `1.0.0`
- Время полного запуска: ≈ 9 минут

## План показа

|     Время | Действие                                                                                            | Проверяемое свойство                  | Ожидаемый результат                                                     |
| --------: | --------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------- |
| 0:00–1:00 | `git status --short`, `git log -1 --oneline`, `git tag -n`, схема API ↔ PostgreSQL                  | чистое дерево, версия и тег совпадают | пустой status, `v1.0.0`, версия `1.0.0` в `package.json`                |
| 1:00–2:00 | `docker compose up --build -d`, `docker compose ps`, `curl /health/ready`                           | воспроизводимый запуск, readiness     | оба сервиса `running/healthy`, `{"status":"ready","version":"1.0.0"}`   |
| 2:00–4:00 | `POST /api/tasks`, `GET /api/tasks?completed=false&priority=high`, `PATCH /api/tasks/:id`, `DELETE` | CRUD и фильтры                        | 201 с `Location`, список отфильтрован, 200, 204                         |
| 4:00–5:00 | `POST` с `categoryId: 999` и сломанным JSON                                                         | безопасная ошибка                     | 400 `VALIDATION_ERROR` / `INVALID_JSON`, без SQLSTATE и текста драйвера |
| 5:00–6:00 | `docker compose restart api`, повторный `GET` созданной записи                                      | постоянство данных                    | id и значения сохранились в volume `postgres_data`                      |
| 6:00–7:00 | `curl -i /api/tasks` и `docker compose logs --tail=20 api`                                          | request id и JSON-лог                 | заголовок `X-Request-Id`, JSON-строка `http_request` с `durationMs`     |
| 7:00–8:00 | `npm run quality`, вкладка Actions                                                                  | локальный gate и CI                   | 57 pass, 0 todo, покрытие ≥ порогов; workflow зелёный                   |
| 8:00–9:00 | `npm test -- variant`, показать `src/health.js`                                                     | вариант 7                             | readiness 503 после начала shutdown, liveness 200                       |

## Запасной сценарий

Если нет сети или сборка образа занимает слишком долго:

- заранее сохранённый вывод `npm run quality` (57 pass, покрытие 94.9% / 89.2% / 93.6%);
- сохранённый лог `npm run release:check` и `npm run smoke`;
- локальный запуск без Docker: `npm start` на `127.0.0.1:5505` с `.env`, затем
  те же `curl`-команды и `npm run smoke`;
- скриншоты `docker compose ps`, `docker compose logs` и зелёного workflow.

Команды, удаляющие volume (`docker compose down -v`), изменяющие историю Git
или раскрывающие `.env`, во время показа не выполняются.
