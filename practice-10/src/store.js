import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';
const noFilters = { completed: null, priority: null, categoryId: null, q: '' };

export function createStore() {
  let tasks;
  let nextId;
  const categories = seedCategories.map(item => ({ ...item }));
  function reset() {
    tasks = seedTasks.map(item => ({ ...item }));
    nextId = Math.max(0, ...tasks.map(item => item.id)) + 1;
    return { reset: true, total: tasks.length };
  }
  reset();
  const copyOf = task => ({ ...task });
  return {
    listTasks: (filters = noFilters) => selectTasks(tasks, filters).map(copyOf),
    getTask: id => { const task = findTask(tasks, id); return task ? copyOf(task) : null; },
    listCategories: () => categories.map(copyOf),
    reset,
    createTask(value) {
      // value уже проверен валидатором: title, priority, categoryId.
      // id и completed назначает только сервер; счётчик не уменьшается
      // при удалении, поэтому длина массива для id не используется.
      const id = nextId;
      const task = {
        id,
        title: value.title,
        completed: false,
        priority: value.priority,
        categoryId: value.categoryId,
      };
      tasks.push(task);
      nextId = id + 1;
      return copyOf(task);
    },
    updateTask(id, changes) {
      // Изменения применяются только к уже проверенным полям (PATCH).
      // Переданные поля заменяют значения, остальные сохраняются;
      // id не меняется и определяется только маршрутом.
      const index = tasks.findIndex(task => task.id === id);
      if (index === -1) return null;
      const current = tasks[index];
      const updated = {
        id: current.id,
        title: current.title,
        completed: current.completed,
        priority: current.priority,
        categoryId: current.categoryId,
      };
      if (Object.hasOwn(changes, 'title')) updated.title = changes.title;
      if (Object.hasOwn(changes, 'completed')) updated.completed = changes.completed;
      if (Object.hasOwn(changes, 'priority')) updated.priority = changes.priority;
      if (Object.hasOwn(changes, 'categoryId')) updated.categoryId = changes.categoryId;
      tasks[index] = updated;
      return copyOf(updated);
    },
    deleteTask(id) {
      // Удаляется только найденная запись. Счётчик nextId не уменьшается:
      // id удалённой записи больше не появится.
      const index = tasks.findIndex(task => task.id === id);
      if (index === -1) return false;
      tasks.splice(index, 1);
      return true;
    },
  };
}
