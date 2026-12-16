import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

// Вариант 7: SQLSTATE и внутренний detail не должны попадать клиенту.
// При мутации «отправить error.message в 500/503-ответе» этот тест падает.
async function withApi(store, run) {
  const running = await startServer(createApp({ store }));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

test('вариант 7: внутренний detail неожиданной ошибки скрыт за INTERNAL_ERROR', async () => {
  const store = createFakeStore();
  store.listTasks = async () => {
    throw Object.assign(new Error('database detail: relation "tasks" does not exist'), {
      code: '42P01',
    });
  };
  await withApi(store, async (origin) => {
    const answer = await request(origin, '/api/tasks');
    assert.equal(answer.response.status, 500);
    assert.equal(answer.body.error.code, 'INTERNAL_ERROR');
    const text = JSON.stringify(answer.body);
    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('relation'), false);
    assert.equal(text.includes('42P01'), false);
  });
});

test('вариант 7: detail PostgreSQL 23503 не попадает в 400-ответ', async () => {
  const store = createFakeStore();
  store.createTask = async () => {
    throw Object.assign(
      new Error('database detail: insert violates foreign key constraint tasks_category_id_fk'),
      { code: '23503' },
    );
  };
  await withApi(store, async (origin) => {
    const answer = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'X', priority: 'high', categoryId: 2 }),
    });
    assert.equal(answer.response.status, 400);
    assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
    const text = JSON.stringify(answer.body);
    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('23503'), false);
    assert.equal(text.includes('tasks_category_id_fk'), false);
  });
});

test('вариант 7: detail PostgreSQL 23514 не попадает в 400-ответ', async () => {
  const store = createFakeStore();
  store.createTask = async () => {
    throw Object.assign(
      new Error('database detail: new row violates check constraint tasks_title_length_chk'),
      { code: '23514' },
    );
  };
  await withApi(store, async (origin) => {
    const answer = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'X', priority: 'high', categoryId: 2 }),
    });
    assert.equal(answer.response.status, 400);
    assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
    const text = JSON.stringify(answer.body);
    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('tasks_title_length_chk'), false);
    assert.equal(text.includes('23514'), false);
  });
});
