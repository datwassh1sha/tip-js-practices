import { buildListTasksQuery, buildUpdateTaskQuery, taskColumns } from './query-builders.js';
import { seedCategories, seedTasks } from './seed-data.js';

const noFilters = { completed: null, priority: null, categoryId: null, q: '' };

// Хранилище поверх одного пула pg. Все methods асинхронные; SQL не знает
// о req/res, а значения передаются только параметрами.
export function createPostgresStore(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('Требуется пул PostgreSQL.');

  return {
    async ping() {
      const result = await pool.query('SELECT 1 AS ok');
      return result.rows[0]?.ok === 1;
    },

    async listCategories() {
      const result = await pool.query('SELECT id, name FROM public.categories ORDER BY id');
      return result.rows;
    },

    async listTasks(filters = noFilters) {
      const query = buildListTasksQuery(filters);
      const result = await pool.query(query);
      return result.rows;
    },

    async getTask(id) {
      const result = await pool.query(
        `SELECT${taskColumns}\nFROM public.tasks\nWHERE id = $1`,
        [id],
      );
      return result.rows[0] ?? null;
    },

    async createTask(value) {
      // id назначает identity, completed — DEFAULT false.
      const result = await pool.query(
        `INSERT INTO public.tasks (title, priority, category_id)
VALUES ($1, $2, $3)
RETURNING${taskColumns}`,
        [value.title, value.priority, value.categoryId],
      );
      return result.rows[0];
    },

    async updateTask(id, changes) {
      const query = buildUpdateTaskQuery(id, changes);
      const result = await pool.query(query);
      // Запись могли удалить после requireTask: строк нет — возвращаем null.
      return result.rows[0] ?? null;
    },

    async deleteTask(id) {
      const result = await pool.query('DELETE FROM public.tasks WHERE id = $1', [id]);
      return result.rowCount === 1;
    },

    async reset() {
      // Транзакция на ОДНОМ клиенте из пула.
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM public.tasks');
        await client.query('DELETE FROM public.categories');

        const categoryValues = [];
        const categoryTuples = seedCategories.map((category, index) => {
          categoryValues.push(category.id, category.name);
          return `($${index * 2 + 1}, $${index * 2 + 2})`;
        });
        await client.query(
          `INSERT INTO public.categories (id, name) VALUES ${categoryTuples.join(', ')}`,
          categoryValues,
        );

        const taskValues = [];
        const taskTuples = seedTasks.map((task, index) => {
          const base = index * 5;
          taskValues.push(task.id, task.title, task.completed, task.priority, task.categoryId);
          return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
        });
        await client.query(
          `INSERT INTO public.tasks (id, title, completed, priority, category_id)
VALUES ${taskTuples.join(', ')}`,
          taskValues,
        );

        await client.query(
          `SELECT setval(pg_get_serial_sequence('public.categories', 'id'),
                         (SELECT max(id) FROM public.categories), true)`,
        );
        await client.query(
          `SELECT setval(pg_get_serial_sequence('public.tasks', 'id'),
                         (SELECT max(id) FROM public.tasks), true)`,
        );
        await client.query('COMMIT');
        return { reset: true, total: seedTasks.length };
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch { /* соединение уже разорвано */ }
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
