import { priorityLabel, statusLabel } from '../labels.js';

// Карточка не хранит копию задачи: при изменении props отображаются данные родителя.
export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  return (
    <li className={task.completed ? 'task task--done' : 'task'} data-task-id={task.id}>
      <div className="task__title">{task.title}</div>
      <p className="task__meta">
        <span className={task.completed ? 'badge badge--done' : 'badge'}>{statusLabel(task.completed)}</span>
        <span className={`badge badge--${task.priority}`}>Приоритет: {priorityLabel(task.priority)}</span>
        <span className="badge">Категория: {categoryName}</span>
      </p>
      <div className="actions">
        <button type="button" onClick={() => onToggle(task.id)}>
          {task.completed ? 'Вернуть в работу' : 'Завершить'}
        </button>
        <button type="button" onClick={() => onEdit(task.id)}>
          Редактировать
        </button>
        <button type="button" className="danger" onClick={() => onDelete(task.id)}>
          Удалить
        </button>
      </div>
    </li>
  );
}
