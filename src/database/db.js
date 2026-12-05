const knex = require('knex');
const knexfile = require('../../knexfile');

const environment = process.env.NODE_ENV || 'development';
const config = knexfile[environment] || knexfile.development;

// Tráfego normal da aplicação utiliza a URL com pooler (DATABASE_URL) e min: 0 para compatibilidade com scale-to-zero do Neon
const db = knex({
  ...config,
  connection: process.env.DATABASE_URL || config.connection,
  pool: {
    min: 0,
    max: 10,
  },
});

module.exports = db;
