import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

function toDraft(initialTask, categories) {
  if (initialTask) {
    return {
      title: initialTask.title,
      priority: initialTask.priority,
      categoryId: String(initialTask.categoryId),
    };
  }
  return {
    title: '',
    priority: 'medium',
    categoryId: categories[0] ? String(categories[0].id) : '',
  };
}

// Владелец черновика и ошибок полей. Родитель передаёт initialTask и onSave(value).
export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => toDraft(initialTask, categories));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');

  const isEditing = initialTask !== null;
  const update = field => event => setDraft(previous => ({ ...previous, [field]: event.target.value }));

  const handleSubmit = event => {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    if (!result.valid) {
      setErrors(result.errors);
      setMessage('');
      return; // при ошибке черновик сохраняется, onSave не вызывается
    }
    setErrors({});
    const saved = onSave(result.value);
    if (saved) {
      setMessage(isEditing ? 'Изменения сохранены.' : 'Задача создана.');
      if (!isEditing) setDraft(toDraft(null, categories)); // очищаем только при успехе
    } else {
      setMessage('Не удалось сохранить задачу.');
    }
  };

  const handleCancel = () => {
    setErrors({});
    setMessage('');
    onCancel();
  };

  return (
    <section aria-label="Форма задачи">
      <h2>{isEditing ? 'Редактирование задачи' : 'Новая задача'}</h2>
      <form noValidate onSubmit={handleSubmit}>
        <label htmlFor="task-title">Название</label>
        <input
          id="task-title"
          type="text"
          value={draft.title}
          onChange={update('title')}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'task-title-error' : undefined}
        />
        {errors.title && (
          <p id="task-title-error" className="error">
            {errors.title}
          </p>
        )}

        <label htmlFor="task-priority">Приоритет</label>
        <select
          id="task-priority"
          value={draft.priority}
          onChange={update('priority')}
          aria-invalid={Boolean(errors.priority)}
          aria-describedby={errors.priority ? 'task-priority-error' : undefined}
        >
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>
        {errors.priority && (
          <p id="task-priority-error" className="error">
            {errors.priority}
          </p>
        )}

        <label htmlFor="task-category">Категория</label>
        <select
          id="task-category"
          value={draft.categoryId}
          onChange={update('categoryId')}
          aria-invalid={Boolean(errors.categoryId)}
          aria-describedby={errors.categoryId ? 'task-category-error' : undefined}
        >
          {categories.map(category => (
            <option key={category.id} value={String(category.id)}>
              {category.name}
            </option>
          ))}
        </select>
        {errors.categoryId && (
          <p id="task-category-error" className="error">
            {errors.categoryId}
          </p>
        )}

        <div className="actions">
          <button type="submit">{isEditing ? 'Сохранить' : 'Создать задачу'}</button>
          {isEditing && (
            <button type="button" onClick={handleCancel}>
              Отмена
            </button>
          )}
        </div>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
