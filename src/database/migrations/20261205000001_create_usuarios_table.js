/**
 * Migration: criação da tabela usuarios
 */
exports.up = function (knex) {
  return knex.schema.createTable('usuarios', (table) => {
    table.increments('id').primary();
    table.string('nome', 100).notNullable();
    table.string('email', 150).notNullable().unique();
    table.string('senha', 100).notNullable();
    table.integer('level').notNullable().defaultTo(1);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('usuarios');
};
