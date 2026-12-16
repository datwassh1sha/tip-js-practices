import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { data: { status: 'ok', database: 'connected' } });
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );
    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);
    const found = await request(origin, '/api/tasks/4');
    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });
  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });
    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

test('POST отклоняет неверный media type, пустой и сломанный JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const wrongType = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '{"title":"X","priority":"high","categoryId":2}',
    });
    assert.equal(wrongType.response.status, 415);
    assert.equal(wrongType.body.error.code, 'UNSUPPORTED_MEDIA_TYPE');

    const emptyBody = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    assert.equal(emptyBody.response.status, 400);
    assert.equal(emptyBody.body.error.code, 'INVALID_JSON');

    const broken = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":',
    });
    assert.equal(broken.response.status, 400);
    assert.equal(broken.body.error.code, 'INVALID_JSON');
    assert.equal(broken.body.error.message.includes('Unexpected'), false);
  });
});

test('валидация отклоняет неизвестное поле и несуществующую категорию без изменения данных', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const before = (await request(origin, '/api/tasks')).body.meta.total;

    const unknown = await request(
      origin,
      '/api/tasks',
      json({ title: 'X', priority: 'high', categoryId: 2, role: 'admin' }),
    );
    assert.equal(unknown.response.status, 400);
    assert.equal(unknown.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Object.hasOwn(unknown.body.error.details, 'role'));

    const missingCategory = await request(
      origin,
      '/api/tasks',
      json({ title: 'X', priority: 'high', categoryId: 999 }),
    );
    assert.equal(missingCategory.response.status, 400);
    assert.ok(Object.hasOwn(missingCategory.body.error.details, 'categoryId'));

    const after = (await request(origin, '/api/tasks')).body.meta.total;
    assert.equal(after, before);
  });
});

test('405 содержит Allow, а OPTIONS возвращает CORS-заголовки', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const notAllowed = await request(origin, '/api/tasks', { method: 'PUT' });
    assert.equal(notAllowed.response.status, 405);
    assert.match(notAllowed.response.headers.get('allow'), /POST/);
    assert.equal(notAllowed.body.error.code, 'METHOD_NOT_ALLOWED');

    const preflight = await fetch(`${origin}/api/tasks`, {
      method: 'OPTIONS',
      headers: { Origin: 'http://127.0.0.1:5173' },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
    assert.match(preflight.headers.get('access-control-allow-methods'), /PATCH/);
    assert.equal(await preflight.text(), '');
  });
});

test('SQLSTATE внешнего ключа и соединения переводятся в безопасные ошибки API', async () => {
  const foreignKeyStore = createFakeStore();
  foreignKeyStore.createTask = async () => {
    throw Object.assign(new Error('database detail: insert violates fk_tasks_category'), {
      code: '23503',
    });
  };
  await withApi({ store: foreignKeyStore }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks',
      json({ title: 'X', priority: 'high', categoryId: 2 }),
    );
    assert.equal(answer.response.status, 400);
    assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
    const text = JSON.stringify(answer.body);
    assert.equal(text.includes('database detail'), false);
    assert.equal(text.includes('23503'), false);
  });

  const connectionStore = createFakeStore();
  connectionStore.ping = async () => {
    throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), { code: '08006' });
  };
  await withApi({ store: connectionStore }, async (origin) => {
    const answer = await request(origin, '/api/health');
    assert.equal(answer.response.status, 503);
    assert.equal(answer.body.error.code, 'DATABASE_UNAVAILABLE');
    const text = JSON.stringify(answer.body);
    assert.equal(text.includes('ECONNREFUSED'), false);
    assert.equal(text.includes('08006'), false);
  });
});

test('гонка удаления между requireTask и PATCH возвращает 404', async () => {
  const store = createFakeStore();
  const update = store.updateTask.bind(store);
  store.updateTask = async (id, changes) => {
    // Запись удалена после requireTask, до UPDATE.
    await store.deleteTask(id);
    return update(id, changes);
  };
  await withApi({ store }, async (origin) => {
    const answer = await request(origin, '/api/tasks/4', json({ completed: true }, 'PATCH'));
    assert.equal(answer.response.status, 404);
    assert.equal(answer.body.error.code, 'TASK_NOT_FOUND');
    assert.deepEqual(answer.body.error.details, { id: 4 });
  });
});
