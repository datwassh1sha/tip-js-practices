// Приёмочные проверки POST /api/tasks (КР3, задание 4). Базовый контракт ПР9 не изменяется.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

let server, base;
before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => (error ? reject(error) : resolve())));
});

const post = body =>
  fetch(`${base}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

test('POST с корректным телом: 201 и задача с назначенным id', async () => {
  const response = await post({ title: '  Новая задача  ', priority: 'high', categoryId: 2 });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.deepEqual(body.data, { id: 35, title: 'Новая задача', completed: false, priority: 'high', categoryId: 2 });
  const list = await (await fetch(`${base}/api/tasks`)).json();
  assert.equal(list.meta.total, 13);
});

for (const [name, body, field] of [
  ['отсутствует title', { priority: 'high', categoryId: 2 }, 'title'],
  ['title из пробелов', { title: '   ', priority: 'high', categoryId: 2 }, 'title'],
  ['title не строка', { title: 42, priority: 'high', categoryId: 2 }, 'title'],
  ['длинный title', { title: 'я'.repeat(301), priority: 'high', categoryId: 2 }, 'title'],
  ['неизвестный приоритет', { title: 'Тест', priority: 'urgent', categoryId: 2 }, 'priority'],
  ['несуществующая категория', { title: 'Тест', priority: 'high', categoryId: 99 }, 'categoryId'],
  ['нет категории', { title: 'Тест', priority: 'high' }, 'categoryId'],
]) {
  test(`POST отклоняет: ${name}`, async () => {
    const response = await post(body);
    assert.equal(response.status, 400);
    assert.match(response.headers.get('content-type'), /^application\/json/);
    const payload = await response.json();
    assert.equal(payload.error.code, 'INVALID_TASK');
    assert.equal(typeof payload.error.details.errors[field], 'string');
  });
}

test('POST с некорректным JSON: 400 INVALID_JSON', async () => {
  const response = await post('{"title": ');
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_JSON');
});

test('POST с массивом вместо объекта: 400 INVALID_TASK', async () => {
  const response = await post('[1,2,3]');
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_TASK');
});

test('Некорректный POST не изменяет набор задач', async () => {
  await post({ title: '   ', categoryId: 99 });
  const list = await (await fetch(`${base}/api/tasks`)).json();
  assert.equal(list.data.every(task => task.title.trim() !== ''), true);
});
