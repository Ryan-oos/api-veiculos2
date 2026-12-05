-- Script SQL de referência para criação das tabelas no PostgreSQL
-- (Equivalente às migrations do Knex em src/database/migrations)

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha VARCHAR(100) NOT NULL,
  level INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS veiculos (
  id SERIAL PRIMARY KEY,
  marca VARCHAR(80) NOT NULL,
  modelo VARCHAR(100) NOT NULL,
  ano INT NOT NULL,
  placa VARCHAR(10) NOT NULL UNIQUE,
  cor VARCHAR(50),
  preco NUMERIC(12, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
