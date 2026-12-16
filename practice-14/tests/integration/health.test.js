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

test('GET /health/live отвечает 200 без обращения к PostgreSQL', async () => {
  const store = createFakeStore();
  store.ping = async () => {
    throw new Error('unexpected database access');
  };
  const forbidden = new Proxy(store, {
    get(target, prop) {
      if (typeof target[prop] === 'function') {
        return () => {
          throw new Error('unexpected database access');
        };
      }
      return target[prop];
    },
  });
  await withApi({ store: forbidden, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/live');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ok' });
  });
});

test('GET /health/ready отвечает 200 и сообщает версию при доступной базе', async () => {
  const store = createFakeStore();
  let pings = 0;
  store.ping = async () => {
    pings += 1;
    return true;
  };
  await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ready', version: '1.0.0' });
    assert.equal(pings, 1);
  });
});

test('GET /health/ready отвечает 503 без внутренних деталей при отказе базы', async () => {
  const store = createFakeStore();
  store.ping = async () => {
    throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432 password=secret'), {
      code: '08006',
    });
  };
  await withApi({ store, releaseVersion: '1.0.0' }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 503);
    assert.deepEqual(body, { status: 'not_ready', version: '1.0.0' });
    const text = JSON.stringify(body);
    assert.equal(text.includes('ECONNREFUSED'), false);
    assert.equal(text.includes('08006'), false);
    assert.equal(text.includes('password'), false);
    assert.equal(text.includes('5432'), false);
  });
});
