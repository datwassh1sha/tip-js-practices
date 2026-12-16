// Исходный набор данных для учебного reset. Те же значения, что в sql/02_seed.sql
// и в API ПР10: 3 категории и 12 задач с прежними id.
export const seedCategories = [
  { id: 1, name: 'Учёба' },
  { id: 2, name: 'Проект' },
  { id: 3, name: 'Организация' },
];

export const seedTasks = [
  { id: 1, title: 'Изучить функции', completed: true, priority: 'medium', categoryId: 1 },
  { id: 4, title: 'Подготовить модель задач', completed: false, priority: 'high', categoryId: 2 },
  { id: 7, title: 'Проверить методы массивов', completed: false, priority: 'low', categoryId: 1 },
  { id: 10, title: 'Оформить README', completed: true, priority: 'medium', categoryId: 3 },
  { id: 13, title: 'Разобрать Promise', completed: false, priority: 'high', categoryId: 1 },
  { id: 16, title: 'Проверить учебный API', completed: true, priority: 'high', categoryId: 2 },
  { id: 19, title: 'Описать контракт запросов', completed: false, priority: 'medium', categoryId: 3 },
  { id: 22, title: 'Подготовить демонстрацию', completed: false, priority: 'low', categoryId: 2 },
  { id: 25, title: 'Исправить обработку ошибок', completed: true, priority: 'high', categoryId: 2 },
  { id: 28, title: 'Добавить фильтры API', completed: false, priority: 'medium', categoryId: 2 },
  { id: 31, title: 'Сверить отчёт', completed: true, priority: 'low', categoryId: 3 },
  { id: 34, title: 'Провести рефакторинг клиента', completed: false, priority: 'high', categoryId: 2 },
];
