import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

// Для каждого приложения собственные копии данных, без открытия порта.
export function createStore() {
  const tasks = seedTasks.map(task => ({ ...task }));
  const categories = seedCategories.map(category => ({ ...category }));
  // Учебный сервер ПР6 назначает id как максимум полного набора плюс 1.
  let nextId = tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
  return {
    listTasks: filters => selectTasks(tasks, filters),
    getTask: id => findTask(tasks, id),
    listCategories: () => categories.map(category => ({ ...category })),
    // КР3, задание 4: запись задачи с уже проверенным черновиком.
    createTask: value => {
      const task = { id: nextId++, title: value.title, completed: false, priority: value.priority, categoryId: value.categoryId };
      tasks.push(task);
      return { ...task };
    },
  };
}
