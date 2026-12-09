import TaskItem from './TaskItem.jsx';

// tasks — уже отфильтрованный массив. Компонент только отображает переданную выборку.
export default function TaskList({ tasks, categories, onToggle, onEdit, onDelete }) {
  const categoryName = id => categories.find(category => category.id === id)?.name ?? 'Без категории';

  return (
    <section aria-label="Список задач">
      <h2>Список задач</h2>
      <p role="status">Найдено задач: {tasks.length}</p>
      {/* Условный рендеринг: пустая выборка заменяется заглушкой вместо списка. */}
      {tasks.length === 0 ? (
        <p className="empty">Список задач пуст</p>
      ) : (
        <ul>
          {tasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={categoryName(task.categoryId)}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
