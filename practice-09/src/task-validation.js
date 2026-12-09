import { ApiError } from './errors.js';

// Контракт проверки тела запроса POST /api/tasks (КР3, задание 4).
// Ожидаемые ошибки пользователя представлены ApiError и обрабатываются общим errorHandler.
export const MESSAGE_MAX = 300;

// Возвращает { value } с нормализованным черновиком либо { errors } по неверным полям.
// Повторно использует parsePositiveId из validation.js: категория — положительное безопасное целое.
export function validateTaskDraft(body, categories, parsePositiveId) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: { body: 'Тело запроса должно быть JSON-объектом.' } };
  }
  const errors = {};
  if (typeof body.title !== 'string') {
    errors.title = 'Поле title обязательно и должно быть строкой.';
  } else if (body.title.trim() === '') {
    errors.title = 'Поле title не должно быть пустым.';
  } else if (body.title.trim().length > MESSAGE_MAX) {
    errors.title = `Поле title не должно быть длиннее ${MESSAGE_MAX} символов.`;
  }
  // Приоритет необязателен: при отсутствии принимается 'medium'.
  const priority = body.priority ?? 'medium';
  if (!['low', 'medium', 'high'].includes(priority)) {
    errors.priority = 'Поле priority должно быть low, medium или high.';
  }
  const categoryId = parsePositiveId(String(body.categoryId ?? ''));
  if (categoryId === null) {
    errors.categoryId = 'Поле categoryId должно быть положительным целым числом.';
  } else if (!categories.some(category => category.id === categoryId)) {
    errors.categoryId = `Категория ${categoryId} не найдена.`;
  }
  if (Object.keys(errors).length > 0) return { errors };
  return { value: { title: body.title.trim(), priority, categoryId }, errors };
}

// Express 5 передаёт отклонённый Promise обработчику ошибок.
export async function readJsonBody(req, limit = 10_000) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Тело запроса слишком велико.');
  }
  if (raw.trim() === '') return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Тело запроса не является корректным JSON.');
  }
}
