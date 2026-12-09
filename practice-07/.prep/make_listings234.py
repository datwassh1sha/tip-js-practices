"""Фрагменты «Листингов 2–4»: хук useTaskData, серверный GET и валидация POST."""
from listing_tools import H, HT, T, B, L, C, lines, dump, wrap_json_line

NBSP = "\u00a0"


def code(items):
    return [T(line.replace(" ", NBSP)) for line in items]


def chunk(title):
    return HT(title)


# ---------------------------------------------------------------- Листинг 2
def listing2():
    hook = lines("practice-08/src/hooks/useTaskData.js")
    blocks = [
        chunk("practice-08/src/hooks/useTaskData.js"),
        T("Состояния хука: данные (snapshot), флаг загрузки (status = 'loading' | 'ready' | 'error'),"),
        T("ошибка чтения (error), ошибка изменения (mutationError) и признак выполнения записи (pending)."),
        *code(hook[0:22]),
        T(""),
        B("**Эффект загрузки (строки 24\u201351).** Зависимости \u2014 api, значения четырёх фильтров и номер "
          "обновления revision; tasks и snapshot не входят в зависимости, иначе результат запроса "
          "запускал бы следующий запрос."),
        *code(hook[23:56]),
        T(""),
        T("У каждого запуска эффекта собственные признак актуальности active и AbortController. "
          "Защита применяется к обеим ветвям: отмена или запоздавший результат не меняют состояние."),
        T(""),
        T("Временный отладочный лог для задания 2 (в строках 20\u201322), по которому снимается скриншот:"),
        *code(hook[19:22]),
        T(""),
        chunk("practice-08/src/hooks/useTaskData.js \u2014 операции изменения"),
        B("**Общая функция mutate (строки 62\u201382).** Блокировка выставляется ссылкой useRef до первого "
          "await, поэтому два синхронных вызова создают только один запрос."),
        *code(hook[57:82]),
        *code(hook[83:103]),
    ]
    blocks.append(C("Листинг 2. Кастомный хук useTaskData: загрузка, отмена и операции API"))
    dump([b for b in blocks if not (b.get("T") is not None and b.get("T") == "")], "listing2.txt")


# ---------------------------------------------------------------- Листинг 3
def listing3():
    routes = lines("practice-09/src/routes.js")
    validation = lines("practice-09/src/validation.js")
    service = lines("practice-09/src/task-service.js")
    blocks = [
        T("Сервер собран из отдельных модулей: routes.js связывает HTTP с логикой, validation.js "
          "проверяет параметры, task-service.js выбирает записи, app.js подключает middleware."),
        T(""),
        chunk("practice-09/src/routes.js — маршрут чтения списка"),
        T("Обработчик извлекает query-параметры из req.originalUrl, проверяет их и формирует "
          "ответ с выборкой и описанием применённых фильтров:"),
        *code(routes[7:8]),
        *code(routes[17:25]),
        T(""),
        chunk("practice-09/src/validation.js — разбор и проверка query-параметров"),
        *code(validation[0:5]),
        *code(validation[11:31]),
        *code(validation[31:])
        ,
        T(""),
        chunk("practice-09/src/task-service.js \u2014 фильтрация и поиск"),
        T("Все условия объединяются через И; отсутствие ограничения обозначается null, "
          "а не «ложным» значением, поэтому completed=false тоже является условием."),
        *code(service[2:]),
        T(""),
        T("Порядок middleware и общий обработчик ошибок в app.js: сначала заголовки и ранний ответ "
          "на OPTIONS, затем Router, затем 404 для неизвестного пути и только потом обработчик ошибок."),
        T("Поэтому INVALID_QUERY из validation.js превращается в 400 с JSON-телом, а не в 500."),
        *code(lines("practice-09/src/app.js")[10:17]),
    ]
    blocks.append(C("Листинг 3. Маршрут GET /api/tasks, разбор query-параметров и выборка"))
    dump(blocks, "listing3.txt")


# ---------------------------------------------------------------- Листинг 4
def listing4():
    routes = lines("practice-09/src/routes.js")
    validation = lines("practice-09/src/validation.js")
    task_validation = lines("practice-09/src/task-validation.js")
    errors = lines("practice-09/src/errors.js")
    blocks = [
        chunk("practice-09/src/routes.js — маршрут создания задачи"),
        T("Express 5 передаёт отклонённый Promise обработчику ошибок, поэтому обработчик объявлен async."),
        *code(routes[26:37]),
        T(""),
        chunk("practice-09/src/task-validation.js — проверка тела запроса"),
        *code(task_validation[0:34]),
        T(""),
        chunk("practice-09/src/task-validation.js — чтение и разбор JSON"),
        *code(task_validation[35:]),
        T(""),
        chunk("practice-09/src/validation.js — общая проверка идентификатора"),
        *code(validation[3:9]),
        T(""),
        chunk("practice-09/src/errors.js — единый формат ошибки"),
        T("Обработчик ошибок вызывается последним и отправляет статус и код из ApiError. "
          "Ожидаемая ошибка пользователя не становится 500:"),
        *code(errors[14:24]),
    ]
    blocks.append(C("Листинг 4. Валидация POST-запроса и ответ 400 с описанием ошибок полей"))
    dump(blocks, "listing4.txt")


if __name__ == "__main__":
    listing2()
    listing3()
    listing4()
    print("ok")
