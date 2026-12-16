import assert from 'node:assert/strict';

const baseUrl = (process.env.SMOKE_BASE_URL ?? 'http://127.0.0.1:5505').replace(/\/$/, '');

const startedAt = performance.now();

async function get(path) {
  const response = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(3000) });
  const body = await response.json();
  return { response, body };
}

const live = await get('/health/live');
assert.equal(live.response.status, 200);
assert.equal(live.body.status, 'ok');
const liveRequestId = live.response.headers.get('x-request-id');
assert.ok(liveRequestId, 'X-Request-Id должен возвращаться');

const ready = await get('/health/ready');
assert.equal(ready.response.status, 200);
assert.equal(ready.body.status, 'ready');
assert.equal(typeof ready.body.version, 'string');

// API ПР12 принимает только фильтры completed, priority, categoryId, q.
const tasks = await get('/api/tasks');
assert.equal(tasks.response.status, 200);
assert.ok(Array.isArray(tasks.body.data));
assert.ok(tasks.body.data.length > 0);

const elapsed = Math.round(performance.now() - startedAt);
console.log(
  `Smoke-проверка ${baseUrl} завершена успешно: live=${live.body.status}, ready=${ready.body.status} v${ready.body.version}, tasks=${tasks.body.data.length}, requestId=${liveRequestId}, ${elapsed} мс.`,
);
