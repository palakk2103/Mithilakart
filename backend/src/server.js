require('dotenv').config();

const { bootstrapProviders } = require('./core/providers/bootstrapProviders');
bootstrapProviders();

const http = require('http');
const config = require('./config');
const { createApp } = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { connectRedis, disconnectRedis } = require('./config/redis');
// Trigger clean startup with updated env and redis fallback
const { resetContainer, getContainer } = require('./bootstrap/container');
const { logger } = require('./utils/logger');
const { eventBus, EVENT_TYPES } = require('./events/EventBus');
const { initSocketGateway, closeSocketGateway } = require('./realtime/SocketGateway');

let server = null;
let isShuttingDown = false;

async function startServer() {
  await connectDatabase();
  await connectRedis(config);
  resetContainer();

  const app = createApp();
  server = http.createServer(app);

  const container = getContainer();
  initSocketGateway(server, container);

  // CR-002 — deadline sweeper. Fulfillment timeouts are persisted timestamps
  // rather than in-memory timers, so this is what actually enforces them.
  // Failure to start must not prevent the API from serving traffic.
  try {
    await container.services.fulfillmentSweeper.start();
    // Cashback for deliveries whose event was lost while the server was down.
    container.services.orderCreditsService.startCatchUp();
    // "Notify me": tells waiting customers once a sold-out product has stock again.
    container.services.stockRequestService.start();
    container.services.priceAlertService.start();
  } catch (error) {
    logger.error({ err: error }, 'CR-002 fulfillment sweeper failed to start');
  }

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, resolve);
  });

  eventBus.publish(EVENT_TYPES.SYSTEM.STARTUP, {
    port: config.port,
    environment: config.env,
  });

  logger.info(
    {
      port: config.port,
      environment: config.env,
      docs: config.api.docsPath,
    },
    'Mithilakart API server started'
  );

  if (process.send) {
    process.send('ready');
  }

  return server;
}

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  logger.info({ signal }, 'Graceful shutdown initiated');

  eventBus.publish(EVENT_TYPES.SYSTEM.SHUTDOWN, { signal });

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out — forcing exit');
    process.exit(1);
  }, config.shutdown.timeoutMs);

  forceExitTimer.unref();

  try {
    try {
      getContainer().services.fulfillmentSweeper.stop();
      getContainer().services.stockRequestService.stop();
      getContainer().services.priceAlertService.stop();
    } catch (error) {
      logger.warn({ err: error }, 'CR-002 fulfillment sweeper stop skipped');
    }

    await closeSocketGateway();

    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    }

    await disconnectDatabase();
    await disconnectRedis();
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Graceful shutdown failed');
    process.exit(1);
  }
}

function registerProcessHandlers() {
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'Unhandled promise rejection');
  });

  process.on('uncaughtException', (error) => {
    logger.error({ err: error }, 'Uncaught exception');
    shutdown('uncaughtException');
  });
}

if (require.main === module) {
  registerProcessHandlers();

  startServer().catch((error) => {
    logger.error({ err: error }, 'Failed to start server');
    process.exit(1);
  });
}

module.exports = {
  startServer,
  shutdown,
};
