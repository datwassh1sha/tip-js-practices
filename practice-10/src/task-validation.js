import { ApiError } from './errors.js';

// Контракт проверки тела POST /api/tasks и PATCH /api/tasks/:id.
// Ожидаемые ошибки пользователя выбрасываются как
// ApiError(400, 'VALIDATION_ERROR', message, details) и обрабатываются
// общим errorHandler. Входной объект не изменяется: при успехе возвращается
// НОВЫЙ объект только из проверенных разрешённых полей.
export const TITLE_MAX = 100;
const PRIORITIES = new Set(['low', 'medium', 'high']);
const POST_FIELDS = ['title', 'priority', 'categoryId'];
const PATCH_FIELDS = ['title', 'priority', 'categoryId', 'completed'];

function fail(message, details) {
  throw new ApiError(400, 'VALIDATION_ERROR', message, details);
}

// Словарь details без прототипа: имя __proto__ из внешнего ввода
// сохраняется как обычный ключ и не меняет прототип объекта.
function collectUnknown(body, allowed) {
  const details = Object.create(null);
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      details[key] = `Поле ${key} не разрешено.`;
    }
  }
  return details;
}

function hasErrors(details) {
  return Object.keys(details).length > 0;
}

function checkTitle(value, details, required) {
  if (value === undefined) {
    if (required) details.title = 'Поле title обязательно.';
    return undefined;
  }
  if (typeof value !== 'string') {
    details.title = 'Поле title должно быть строкой.';
    return undefined;
  }
  const title = value.trim();
  if (title.length === 0) {
    details.title = 'Название не должно быть пустым.';
    return undefined;
  }
  if (title.length > TITLE_MAX) {
    details.title = `Название не должно быть длиннее ${TITLE_MAX} символов.`;
    return undefined;
  }
  return title;
}

function checkPriority(value, details, required) {
  if (value === undefined) {
    if (required) details.priority = 'Поле priority обязательно.';
    return undefined;
  }
  // Строгие значения: 'HIGH' или null не приводятся к допустимым.
  if (typeof value !== 'string' || !PRIORITIES.has(value)) {
    details.priority = 'Поле priority должно быть low, medium или high.';
    return undefined;
  }
  return value;
}

function checkCategoryId(value, details, required, categoryIds) {
  if (value === undefined) {
    if (required) details.categoryId = 'Поле categoryId обязательно.';
    return undefined;
  }
  // В JSON-теле категория — число, а не строка: '2' отклоняется.
  if (!Number.isSafeInteger(value) || value <= 0) {
    details.categoryId = 'Поле categoryId должно быть положительным целым числом.';
    return undefined;
  }
  if (!categoryIds.has(value)) {
    details.categoryId = `Категория ${value} не найдена.`;
    return undefined;
  }
  return value;
}

function checkCompleted(value, details) {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') {
    details.completed = 'Поле completed должно быть boolean.';
    return undefined;
  }
  return value;
}

export function validateTaskInput(value, { partial = false, categoryIds } = {}) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail('Тело запроса должно быть JSON-объектом.', { body: 'Ожидался JSON-объект.' });
  }
  // POST: title, priority, categoryId обязательны; id и completed запрещены.
  // PATCH: хотя бы одно из title, priority, categoryId, completed; id запрещён.
  const allowed = partial ? PATCH_FIELDS : POST_FIELDS;
  const details = collectUnknown(value, allowed);
  const has = key => Object.hasOwn(value, key);
  const ids = categoryIds ?? new Set();

  const title = checkTitle(has('title') ? value.title : undefined, details, !partial);
  const priority = checkPriority(has('priority') ? value.priority : undefined, details, !partial);
  const categoryId = checkCategoryId(has('categoryId') ? value.categoryId : undefined, details, !partial, ids);
  // При POST completed запрещён (попадает в collectUnknown), при PATCH — проверяется.
  const completed = partial ? checkCompleted(has('completed') ? value.completed : undefined, details) : undefined;

  if (partial && !hasErrors(details)
      && !has('title') && !has('priority') && !has('categoryId') && !has('completed')) {
    details.body = 'PATCH должен содержать хотя бы одно поле.';
  }
  if (hasErrors(details)) fail('Данные не прошли проверку.', details);

  // Для PATCH отсутствующие поля не добавляются: возвращается только то,
  // что клиент передал и что прошло проверку.
  const result = {};
  if (title !== undefined) result.title = title;
  if (priority !== undefined) result.priority = priority;
  if (categoryId !== undefined) result.categoryId = categoryId;
  if (completed !== undefined) result.completed = completed;
  return result;
}
