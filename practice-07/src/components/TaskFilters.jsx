const EMPTY_FILTERS = Object.freeze({ q: '', completed: '', priority: '', categoryId: '' });
const STATUS_CHIPS = Object.freeze([
  { value: '', label: 'Все' },
  { value: 'false', label: 'В работе' },
  { value: 'true', label: 'Завершённые' },
]);

// Поле получает value из props и сообщает новое значение наверх через onChange.
export default function TaskFilters({ filters, categories, onChange }) {
  const update = field => event => onChange({ ...filters, [field]: event.target.value });

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>
      <label htmlFor="filter-q">Поиск по названию</label>
      <input id="filter-q" type="search" value={filters.q} onChange={update('q')} placeholder="Например, провер" />

      <label htmlFor="filter-completed">Статус</label>
      <select id="filter-completed" value={filters.completed} onChange={update('completed')}>
        <option value="">Все</option>
        <option value="false">В работе</option>
        <option value="true">Выполненные</option>
      </select>

      <label htmlFor="filter-priority">Приоритет</label>
      <select id="filter-priority" value={filters.priority} onChange={update('priority')}>
        <option value="">Любой</option>
        <option value="low">Низкий</option>
        <option value="medium">Средний</option>
        <option value="high">Высокий</option>
      </select>

      <label htmlFor="filter-category">Категория</label>
      <select id="filter-category" value={filters.categoryId} onChange={update('categoryId')}>
        <option value="">Любая</option>
        {categories.map(category => (
          <option key={category.id} value={String(category.id)}>
            {category.name}
          </option>
        ))}
      </select>

      <div className="actions">
        <button type="button" onClick={() => onChange({ ...EMPTY_FILTERS })}>
          Сбросить фильтры
        </button>
      </div>
      <ul className="filter-chips" aria-label="Быстрый выбор статуса">
        {STATUS_CHIPS.map(chip => (
          <li key={chip.value || 'all'}>
            <button
              type="button"
              className={filters.completed === chip.value ? 'chip chip--active' : 'chip'}
              aria-pressed={filters.completed === chip.value}
              onClick={() => onChange({ ...filters, completed: chip.value })}
            >
              {chip.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
