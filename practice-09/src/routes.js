import { Router } from 'express';
import { ApiError } from './errors.js';
import { parseFilters, parsePositiveId } from './validation.js';
import { readJsonBody, validateTaskDraft } from './task-validation.js';

const ALLOW = 'GET, HEAD, OPTIONS, POST';

export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  router.get('/health', (req, res) => res.json({ data: { status: 'ok' } }));

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    return res.status(200).json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    // Query-строка не входит в путь маршрута, поэтому разбирается отдельно.
    const { searchParams } = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(searchParams);
    const data = store.listTasks(filters);
    // meta.total — размер выборки, а не всего хранилища.
    return res.status(200).json({ data, meta: { total: data.length, filters } });
  });

  // КР3, задание 4: проверка тела запроса при создании задачи.
  router.post('/tasks', async (req, res) => {
    const body = await readJsonBody(req);
    const { value, errors } = validateTaskDraft(body, store.listCategories(), parsePositiveId);
    if (Object.keys(errors).length > 0) {
      // Ожидаемая ошибка пользователя: 400 с описанием ошибок полей, а не 500.
      throw new ApiError(400, 'INVALID_TASK', 'Некорректные данные задачи.', { errors });
    }
    const task = store.createTask(value);
    return res.status(201).json({ data: task });
  });

  router.get('/tasks/:id', (req, res) => {
    // Express уже декодировал req.params.id; повторный decodeURIComponent не нужен.
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Идентификатор задачи должен быть положительным целым числом.', { id: req.params.id });
    const task = store.getTask(id);
    if (task === null) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    return res.status(200).json({ data: task });
  });

  // 405 регистрируется после GET и POST, иначе перехватил бы чтение и создание.
  for (const path of ['/health', '/categories', '/tasks', '/tasks/:id']) {
    router.all(path, (req, res, next) => {
      res.set('Allow', ALLOW);
      next(new ApiError(405, 'METHOD_NOT_ALLOWED', `Метод ${req.method} не поддерживается для ${path}.`));
    });
  }

  // OPTIONS уже обработан приложением; HEAD поддерживается GET-маршрутами.
  return router;
}
