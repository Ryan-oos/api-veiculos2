/**
 * Migration: criação da tabela veiculos
 */
exports.up = function (knex) {
  return knex.schema.createTable('veiculos', (table) => {
    table.increments('id').primary();
    table.string('marca', 80).notNullable();
    table.string('modelo', 100).notNullable();
    table.integer('ano').notNullable();
    table.string('placa', 10).notNullable().unique();
    table.string('cor', 50);
    table.decimal('preco', 12, 2);
    table.timestamps(true, true);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('veiculos');
};
