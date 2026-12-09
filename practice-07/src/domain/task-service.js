// Чистые функции: без React, DOM, сети, случайных значений и изменения аргументов.
// Точные контракты и допустимые входы приведены в методичке.

const PRIORITIES = Object.freeze(['low', 'medium', 'high']);
const TITLE_MAX = 100;

function normalizeTitle(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim();
}

// Категория принимается только как запись целого числа без "хвоста": '2x' и '1.5' недопустимы,
// поэтому parseInt недостаточно.
function parseCategoryId(raw, categories) {
  let value;
  if (typeof raw === 'number') {
    value = raw;
  } else if (typeof raw === 'string' && /^\d+$/.test(raw)) {
    value = Number(raw);
  } else {
    return null;
  }
  if (!Number.isInteger(value)) return null;
  const exists = categories.some(category => category.id === value);
  return exists ? value : null;
}

export function validateTaskDraft(draft, categories) {
  const source = draft ?? {};
  const errors = {};

  const title = normalizeTitle(source.title);
  if (!title) {
    errors.title = 'Укажите название задачи.';
  } else if (title.length > TITLE_MAX) {
    errors.title = `Название не должно быть длиннее ${TITLE_MAX} символов.`;
  }

  const priority = source.priority;
  if (!PRIORITIES.includes(priority)) {
    errors.priority = 'Выберите приоритет: низкий, средний или высокий.';
  }

  const categoryId = parseCategoryId(source.categoryId, categories);
  if (categoryId === null) {
    errors.categoryId = 'Выберите существующую категорию.';
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority, categoryId } : null,
    errors,
  };
}

export function selectTasks(tasks, filters) {
  const { q = '', completed = '', priority = '', categoryId = '' } = filters ?? {};
  const query = String(q).trim().toLocaleLowerCase('ru-RU');
  const categoryValue = categoryId === '' ? null : Number(categoryId);

  return tasks.filter(task => {
    // Пустая строка отключает условие. Для статуса обязательно явное сравнение:
    // Boolean('false') === true.
    if (completed === 'true' && task.completed !== true) return false;
    if (completed === 'false' && task.completed !== false) return false;
    if (priority && task.priority !== priority) return false;
    if (categoryValue !== null && task.categoryId !== categoryValue) return false;
    if (query && !task.title.toLocaleLowerCase('ru-RU').includes(query)) return false;
    return true;
  });
}

export function getTaskStats(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  return { total, completed, active: total - completed };
}

function assertNewId(tasks, id) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new RangeError('Идентификатор задачи должен быть положительным целым числом.');
  }
  if (tasks.some(task => task.id === id)) {
    throw new RangeError(`Задача с идентификатором ${id} уже существует.`);
  }
}

export function addTask(tasks, value, id) {
  assertNewId(tasks, id);
  return [...tasks, { id, title: value.title, priority: value.priority, categoryId: value.categoryId, completed: false }];
}

export function updateTask(tasks, id, value) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.map(task =>
    task.id === id
      ? { ...task, title: value.title, priority: value.priority, categoryId: value.categoryId }
      : task,
  );
}

export function toggleTask(tasks, id) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.map(task => (task.id === id ? { ...task, completed: !task.completed } : task));
}

export function removeTask(tasks, id) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.filter(task => task.id !== id);
}
