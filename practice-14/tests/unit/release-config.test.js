import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const base = { DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test' };

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  assert.equal(readConfig({ ...base, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.equal(readConfig({ ...base, API_HOST: 'localhost' }).host, 'localhost');
  assert.equal(readConfig(base).host, '127.0.0.1');
  for (const API_HOST of ['', '   ', 'a b', 'x'.repeat(256)]) {
    assert.throws(() => readConfig({ ...base, API_HOST }), /API_HOST/, JSON.stringify(API_HOST));
  }
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const config = readConfig(base);
  assert.equal(config.environment, 'development');
  assert.equal(config.logLevel, 'info');
  assert.equal(config.releaseVersion, '0.0.0-local');
  assert.deepEqual(
    {
      ...readConfig({
        ...base,
        NODE_ENV: 'production',
        LOG_LEVEL: 'warn',
        RELEASE_VERSION: '1.2.3',
      }),
    },
    {
      host: '127.0.0.1',
      port: 5505,
      connectionString: base.DATABASE_URL,
      enableDebugReset: false,
      environment: 'production',
      logLevel: 'warn',
      releaseVersion: '1.2.3',
    },
  );
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  assert.throws(() => readConfig({ ...base, NODE_ENV: 'staging' }), /NODE_ENV/);
  assert.throws(() => readConfig({ ...base, LOG_LEVEL: 'trace' }), /LOG_LEVEL/);
  for (const RELEASE_VERSION of ['', '1.0.0 ', '1.0.0/../x', 'x'.repeat(65), 'версия']) {
    assert.throws(
      () => readConfig({ ...base, RELEASE_VERSION }),
      /RELEASE_VERSION/,
      JSON.stringify(RELEASE_VERSION),
    );
  }
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  assert.throws(
    () => readConfig({ ...base, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /ENABLE_DEBUG_RESET/,
  );
  assert.equal(
    readConfig({ ...base, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'false' }).enableDebugReset,
    false,
  );
});
