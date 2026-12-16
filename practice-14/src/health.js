import { Router } from 'express';

// Liveness не обращается к PostgreSQL: процесс жив, даже если база недоступна.
// Readiness вызывает store.ping(), при отказе отвечает 503 без внутренних деталей.
// Начало shutdown процесс объявляет заранее (beginShutdown), чтобы readiness
// успел вернуть 503 до того, как HTTP-сервер перестанет принимать соединения.
export function createHealthRouter({
  store,
  releaseVersion = '0.0.0-local',
  isShuttingDown = () => false,
} = {}) {
  if (!store) {
    throw new TypeError('Для health router требуется хранилище.');
  }
  const router = Router({ caseSensitive: true });

  router.get('/live', (req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/ready', async (req, res) => {
    if (isShuttingDown()) {
      return res.status(503).json({ status: 'not_ready', version: releaseVersion });
    }
    let ready;
    try {
      ready = (await store.ping()) === true;
    } catch {
      ready = false;
    }
    if (ready !== true) {
      return res.status(503).json({ status: 'not_ready', version: releaseVersion });
    }
    return res.json({ status: 'ready', version: releaseVersion });
  });

  return router;
}
