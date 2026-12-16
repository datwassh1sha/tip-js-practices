export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

// В LIKE/ILIKE символы %, _ и \ имеют специальный смысл. API ПР10 выполнял
// буквальный поиск подстроки, поэтому перед добавлением % их нужно экранировать.
export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

// Динамически собирает SELECT для списка задач. От клиента принимаются только
// значения-параметры; фрагменты SQL выбираются из фиксированного набора.
// Порядок условий фиксирован: completed, priority, category_id, q.
export function buildListTasksQuery(filters = {}) {
  const { completed = null, priority = null, categoryId = null, q = '' } = filters;
  const conditions = [];
  const values = [];
  if (completed !== null && completed !== undefined) {
    values.push(completed);
    conditions.push(`completed = $${values.length}`);
  }
  if (priority !== null && priority !== undefined) {
    values.push(priority);
    conditions.push(`priority = $${values.length}`);
  }
  if (categoryId !== null && categoryId !== undefined) {
    values.push(categoryId);
    conditions.push(`category_id = $${values.length}`);
  }
  if (typeof q === 'string' && q.length > 0) {
    values.push(`%${escapeLikePattern(q)}%`);
    conditions.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }
  const where = conditions.length > 0 ? `\nWHERE ${conditions.join('\n  AND ')}` : '';
  const text = `SELECT${taskColumns}\nFROM public.tasks${where}\nORDER BY id`;
  return { text, values };
}

// Разрешённые поля PATCH в фиксированном порядке и их имена колонок.
const UPDATABLE = [
  ['title', 'title'],
  ['completed', 'completed'],
  ['priority', 'priority'],
  ['categoryId', 'category_id'],
];

// Динамический UPDATE только для переданных полей. Значения идут первыми
// параметрами, id — последним. Неизвестные поля и пустой набор отклоняются.
export function buildUpdateTaskQuery(id, changes) {
  const keys = changes && typeof changes === 'object' ? Object.keys(changes) : [];
  const known = new Set(UPDATABLE.map(([key]) => key));
  const unknown = keys.filter(key => !known.has(key));
  if (unknown.length > 0) {
    throw new TypeError(`Неизвестные поля изменения: ${unknown.join(', ')}.`);
  }
  const assignments = [];
  const values = [];
  for (const [key, column] of UPDATABLE) {
    if (!Object.hasOwn(changes, key) || changes[key] === undefined) continue;
    values.push(changes[key]);
    assignments.push(`${column} = $${values.length}`);
  }
  if (assignments.length === 0) {
    throw new TypeError('PATCH должен содержать хотя бы одно поле изменения.');
  }
  values.push(id);
  const text = `UPDATE public.tasks
SET ${assignments.join(', ')}
WHERE id = $${values.length}
RETURNING${taskColumns}`;
  return { text, values };
}
