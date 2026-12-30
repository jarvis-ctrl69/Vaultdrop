import { createApp } from './app.js';

const { app, store, config, logger } = createApp();

const server = app.listen(config.port, () => {
  logger.log({
    level: 'INFO',
    event: 'server_started',
    severity: 'LOW',
    ip: '127.0.0.1',
    route: '-',
    method: '-',
    status: 200,
    message: `VaultDrop API listening on port ${config.port} (store=${store.kind})`,
  });
});

async function shutdown(signal) {
  logger.log({
    level: 'INFO',
    event: 'server_shutting_down',
    severity: 'LOW',
    ip: '127.0.0.1',
    route: '-',
    method: '-',
    status: 200,
    message: `Received ${signal}, closing HTTP server and store connection`,
  });
  server.close(async () => {
    await store.quit();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
