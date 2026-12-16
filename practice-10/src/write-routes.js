import { ApiError } from './errors.js';
import { jsonBody } from './json-body.js';
import { requireTask } from './task-resource.js';
import { validateTaskInput } from './task-validation.js';

// Маршруты записи: POST /tasks, PATCH /tasks/:id, DELETE /tasks/:id.
// JSON-тело разбирается только для POST и PATCH; DELETE и OPTIONS тела не
// читают. Ошибки передаются финальному errorHandler через ApiError.
export function registerWriteRoutes(router, store) {
  router.post('/tasks', ...jsonBody, (req, res) => {
    const categoryIds = new Set(store.listCategories().map(category => category.id));
    const value = validateTaskInput(req.body, { partial: false, categoryIds });
    const task = store.createTask(value);
    // Location: относительный путь к созданному ресурсу.
    res.set('Location', `/api/tasks/${task.id}`);
    return res.status(201).json({ data: task });
  });

  router.patch('/tasks/:id', requireTask(store), ...jsonBody, (req, res) => {
    const categoryIds = new Set(store.listCategories().map(category => category.id));
    const changes = validateTaskInput(req.body, { partial: true, categoryIds });
    // Запись могли удалить, пока читалось тело: результат проверяется заново.
    const task = store.updateTask(req.task.id, changes);
    if (task === null) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id: req.task.id });
    }
    return res.status(200).json({ data: task });
  });

  router.delete('/tasks/:id', requireTask(store), (req, res) => {
    const deleted = store.deleteTask(req.task.id);
    if (!deleted) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id: req.task.id });
    }
    // 204: без JSON и без тела.
    return res.status(204).end();
  });
}
