// Все фильтры объединяются через И. Исходный массив не изменяется.
export function selectTasks(tasks, filters) {
  const { completed = null, priority = null, categoryId = null, q = '' } = filters ?? {};
  const hasRestrictions = completed !== null || priority !== null || categoryId !== null || q !== '';
  if (!hasRestrictions) return tasks.slice();

  // Для поиска и названий используется одна и та же локаль.
  const needles = q.toLocaleLowerCase('ru-RU');
  return tasks.filter(task => {
    // Отсутствие ограничения — именно null; false тоже является условием.
    if (completed !== null && task.completed !== completed) return false;
    if (priority !== null && task.priority !== priority) return false;
    if (categoryId !== null && task.categoryId !== categoryId) return false;
    if (q !== '' && !task.title.toLocaleLowerCase('ru-RU').includes(needles)) return false;
    return true;
  });
}

// Поиск по полю id, не по индексу. Возвращает задачу или null.
export function findTask(tasks, id) {
  return tasks.find(task => task.id === id) ?? null;
}
