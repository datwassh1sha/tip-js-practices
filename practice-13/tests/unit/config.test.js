import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

test('readConfig читает полную корректную конфигурацию', () => {
  const config = readConfig({
    API_PORT: '5513',
    DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test',
    ENABLE_DEBUG_RESET: 'true',
  });
  assert.deepEqual(config, {
    port: 5513,
    connectionString: 'postgresql://user:password@127.0.0.1:5432/test',
    enableDebugReset: true,
  });
});

test('readConfig использует безопасные значения по умолчанию', () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://example' });
  assert.equal(config.port, 5505);
  assert.equal(config.enableDebugReset, false);
});

test('readConfig отклоняет отсутствие DATABASE_URL и строку из пробелов', () => {
  for (const env of [{}, { DATABASE_URL: '   ' }]) {
    assert.throws(
      () => readConfig(env),
      (error) =>
        error instanceof Error &&
        /DATABASE_URL/.test(error.message) &&
        !error.message.includes('password'),
      JSON.stringify(env),
    );
  }
});

test('readConfig отклоняет порт вне диапазона и нечисловой порт', () => {
  for (const API_PORT of ['0', '1023', '65536', 'abc', '55a5', ' 5505', '5505.0', '-1']) {
    assert.throws(
      () => readConfig({ DATABASE_URL: 'postgresql://example', API_PORT }),
      /API_PORT/,
      API_PORT,
    );
  }
  const lower = readConfig({ DATABASE_URL: 'postgresql://example', API_PORT: '1024' });
  const upper = readConfig({ DATABASE_URL: 'postgresql://example', API_PORT: '65535' });
  assert.equal(lower.port, 1024);
  assert.equal(upper.port, 65535);
});

test('readConfig принимает только true или false для ENABLE_DEBUG_RESET', () => {
  const env = { DATABASE_URL: 'postgresql://example' };
  assert.equal(readConfig({ ...env, ENABLE_DEBUG_RESET: 'true' }).enableDebugReset, true);
  assert.equal(readConfig({ ...env, ENABLE_DEBUG_RESET: 'false' }).enableDebugReset, false);
  for (const ENABLE_DEBUG_RESET of ['1', '0', 'TRUE', 'yes', '', ' true']) {
    assert.throws(
      () => readConfig({ ...env, ENABLE_DEBUG_RESET }),
      /ENABLE_DEBUG_RESET/,
      ENABLE_DEBUG_RESET,
    );
  }
});
