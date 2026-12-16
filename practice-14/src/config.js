const ENVIRONMENTS = new Set(['development', 'test', 'production']);
const LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error']);
const RELEASE_VERSION = /^[A-Za-z0-9._-]{1,64}$/;

function parseHost(raw) {
  const host = raw.trim();
  if (!host || host.length > 255 || /\s/.test(host)) {
    throw new Error('API_HOST должен быть непустой строкой без пробелов, не длиннее 255 символов.');
  }
  return host;
}

function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${name} должен быть true или false.`);
}

function parseEnvironment(raw) {
  const value = raw ?? 'development';
  if (!ENVIRONMENTS.has(value)) {
    throw new Error(`NODE_ENV должен быть development, test или production: ${value}.`);
  }
  return value;
}

function parseLogLevel(raw) {
  const value = raw ?? 'info';
  if (!LOG_LEVELS.has(value)) {
    throw new Error(`LOG_LEVEL должен быть debug, info, warn или error: ${value}.`);
  }
  return value;
}

function parseReleaseVersion(raw) {
  const value = raw ?? '0.0.0-local';
  if (!RELEASE_VERSION.test(value)) {
    throw new Error('RELEASE_VERSION должен содержать 1–64 символа: буквы, цифры, ., _, -.');
  }
  return value;
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }
  const environment = parseEnvironment(env.NODE_ENV);
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');
  if (environment === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET=true запрещён в production.');
  }
  return {
    host: parseHost(env.API_HOST ?? '127.0.0.1'),
    port: parsePort(env.API_PORT ?? '5505'),
    connectionString,
    enableDebugReset,
    environment,
    logLevel: parseLogLevel(env.LOG_LEVEL),
    releaseVersion: parseReleaseVersion(env.RELEASE_VERSION),
  };
}
