require('dotenv').config();
const ClientPG = require('knex/lib/dialects/postgres');
const neonServerless = require('@neondatabase/serverless');

function resolveClient(connectionUrl) {
  const isNeon = typeof connectionUrl === 'string' && connectionUrl.includes('.neon.tech');
  if (isNeon && typeof globalThis.WebSocket !== 'undefined') {
    neonServerless.neonConfig.webSocketConstructor = globalThis.WebSocket;
    class NeonPGClient extends ClientPG {
      _driver() {
        return neonServerless;
      }
    }
    return NeonPGClient;
  }
  return 'pg';
}

const migrationConnection = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

const baseConfig = {
  client: resolveClient(migrationConnection),
  connection: migrationConnection,
  migrations: {
    directory: './src/database/migrations',
    tableName: 'knex_migrations',
  },
};

module.exports = {
  development: baseConfig,
  production: baseConfig,
};
