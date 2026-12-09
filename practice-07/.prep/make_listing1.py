"""Фрагменты «Листинга 1» (задание 1): TaskList, TaskItem, фильтрация в App и активный фильтр."""
from listing_tools import H, HT, T, B, L, C, lines, dump

blocks = []


def chunk(title):
    blocks.append(HT(title))


def code(items):
    for line in items:
        blocks.append(T(line.replace(" ", "\u00a0")))


task_list = lines("practice-07/src/components/TaskList.jsx")
chunk("practice-07/src/components/TaskList.jsx")
code(task_list[0:4])
code(task_list[7:12])
blocks.append(B("**Условный рендеринг и .map (строки 13–26):** пустая выборка заменяется заглушкой, "
                "иначе список строится через .map с key={task.id}."))
code(task_list[12:26])

chunk("practice-07/src/components/TaskItem.jsx — карточка задачи")
code(lines("practice-07/src/components/TaskItem.jsx")[3:])

chunk("practice-07/src/App.jsx — состояние фильтров и вычисление выборки")
code(lines("practice-07/src/App.jsx")[9:21])

filters = lines("practice-07/src/components/TaskFilters.jsx")
chunk("practice-07/src/components/TaskFilters.jsx — управляемые поля и активный фильтр")
code(filters[0:7])
code(filters[42:58])
blocks.append(T("Активное состояние подтверждается для экранных дикторов атрибутом aria-pressed, "
                "а визуально — классом chip--active."))
blocks.append(T("Соответствие фильтра выборке обеспечивает чистая функция selectTasks:"))
svc = lines("practice-07/src/domain/task-service.js")
start = next(i for i, line in enumerate(svc) if line.startswith("export function selectTasks"))
code(svc[start:start + 16])

blocks.append(C("Листинг 1. Условный вывод списка, итерация .map и клиентская фильтрация"))
dump(blocks, "listing1.txt")
print("listing1 code lines:", sum(1 for b in blocks if "T" in b and b["T"].strip()))
