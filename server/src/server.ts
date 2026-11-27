import app from './app';
import { config } from './config/env';
import { checkDbConnection } from './config/db';
import { elasticsearch } from './config/elasticsearch';

async function bootstrap() {
  console.log('🚀 Initializing Nexvia Multi-Vendor Marketplace Server...');

  // Check DB connection
  await checkDbConnection();

  // Check Elasticsearch connection
  await elasticsearch.checkConnection();

  const server = app.listen(config.port, () => {
    console.log(`✨ Server running on http://localhost:${config.port}`);
    console.log(`📖 Swagger API Docs: http://localhost:${config.port}/api/docs`);
    console.log(`⚡ Environment: ${config.env}`);
  });

  const shutdown = () => {
    console.log('\n🛑 Gracefully shutting down server...');
    server.close(() => {
      console.log('Server closed successfully.');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch(err => {
  console.error('Fatal initialization error:', err);
  process.exit(1);
});
