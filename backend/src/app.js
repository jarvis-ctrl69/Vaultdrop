import cors from 'cors';
import express from 'express';
import { loadConfig } from './config/env.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import { createSiemMiddleware } from './middleware/siemMiddleware.js';
import { createMetrics } from './metrics/prometheus.js';
import { createAuditRouter } from './routes/audit.js';
import { createAuthRouter } from './routes/auth.js';
import { createDropsRouter } from './routes/drops.js';
import { createHealthRouter } from './routes/health.js';
import { createSimulatorRouter } from './routes/simulator.js';
import { createDropService } from './services/dropService.js';
import { createMemoryStore, createRedisStore } from './services/store.js';
import { createSiemLogger } from './utils/logger.js';

/**
 * Assemble the Express application with injected or default dependencies.
 */
export function createApp({ store: customStore, config: configOverrides, silentLogs = false } = {}) {
  const config = loadConfig(configOverrides);
  const store =
    customStore ||
    (config.useMemoryStore ? createMemoryStore() : createRedisStore(config.redisUrl));

  const metrics = createMetrics(config.podName);
  const logger = createSiemLogger({
    podName: config.podName,
    nodeName: config.nodeName,
    metrics,
    silent: silentLogs,
  });

  const dropService = createDropService({ store, config, logger, metrics });
  const authMiddleware = createAuthMiddleware({ config, logger });

  const app = express();
  app.set('trust proxy', true);
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '64kb' }));
  app.use(createSiemMiddleware({ config, metrics }));
  app.use(createRateLimiter({ store, config, logger }));

  app.use('/', createHealthRouter({ store, config, metrics }));
  app.use('/api/auth', createAuthRouter({ config, logger, authMiddleware }));
  app.use('/api/drops', createDropsRouter({ dropService, authMiddleware }));
  app.use('/api/audit', createAuditRouter({ dropService, logger, config, authMiddleware }));
  app.use(
    '/api/simulate',
    createSimulatorRouter({ dropService, config, logger, authMiddleware })
  );

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found.', pod: config.podName });
  });

  app.use((err, req, res, _next) => {
    logger.log({
      level: 'ERROR',
      event: 'unhandled_server_error',
      severity: 'HIGH',
      ip: req.clientIp,
      route: req.originalUrl || req.path,
      method: req.method,
      status: 500,
      message: err.message || 'Internal server error',
    });
    res.status(500).json({ error: 'Internal server error.', pod: config.podName });
  });

  return { app, store, config, logger, metrics };
}
