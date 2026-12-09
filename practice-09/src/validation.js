import { ApiError } from './errors.js';

// raw: строка; результат: безопасное положительное целое либо null.
export function parsePositiveId(raw) {
  // Одного parseInt недостаточно: он принял бы '4abc' как 4, а '01' как 1.
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

const ALLOWED = new Set(['completed', 'priority', 'categoryId', 'q']);
const PRIORITIES = new Set(['low', 'medium', 'high']);
const Q_MAX = 100;

function invalid(message) {
  return new ApiError(400, 'INVALID_QUERY', message);
}

// URLSearchParams -> { completed: boolean|null, priority: string|null,
// categoryId: number|null, q: string }. Ошибка: ApiError(400, 'INVALID_QUERY', ...).
// Неизвестные и повторяющиеся параметры запрещены. Правила — в методичке.
export function parseFilters(searchParams) {
  // 1. Имена параметров. Превращать параметры в объект до проверки нельзя: теряются дубликаты.
  const names = [...new Set(searchParams.keys())];
  for (const name of names) {
    if (!ALLOWED.has(name)) throw invalid(`Неизвестный параметр: ${name}.`);
    if (searchParams.getAll(name).length > 1) throw invalid(`Параметр ${name} указан более одного раза.`);
  }

  const filters = { completed: null, priority: null, categoryId: null, q: '' };

  // 2. Значения. Пустая строка отличается от отсутствия параметра.
  if (searchParams.has('completed')) {
    const raw = searchParams.get('completed');
    // Boolean('false') === true, поэтому допустимые строки проверяются явно.
    if (raw !== 'true' && raw !== 'false') throw invalid('Статус должен быть true или false.');
    filters.completed = raw === 'true';
  }
  if (searchParams.has('priority')) {
    const raw = searchParams.get('priority');
    if (!PRIORITIES.has(raw)) throw invalid('Приоритет должен быть low, medium или high.');
    filters.priority = raw;
  }
  if (searchParams.has('categoryId')) {
    const value = parsePositiveId(searchParams.get('categoryId'));
    if (value === null) throw invalid('Категория должна быть положительным целым числом.');
    filters.categoryId = value;
  }
  if (searchParams.has('q')) {
    const q = searchParams.get('q').trim();
    if (q.length > Q_MAX) throw invalid(`Поиск не должен быть длиннее ${Q_MAX} символов.`);
    filters.q = q;
  }
  return filters;
}
