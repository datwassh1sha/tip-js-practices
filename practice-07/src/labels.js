export const PRIORITY_LABELS = Object.freeze({ low: 'Низкий', medium: 'Средний', high: 'Высокий' });

export function priorityLabel(priority) {
  return PRIORITY_LABELS[priority] ?? 'Неизвестный';
}

export function statusLabel(completed) {
  return completed ? 'Выполнена' : 'В работе';
}
