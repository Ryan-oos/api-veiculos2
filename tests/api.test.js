const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'segredo_de_teste_unitario_muito_longo_e_seguro_123456';
process.env.JWT_EXPIRES_IN = '1h';

// Banco em memória simulando a interface Knex usada pelos controllers
function createInMemoryDb() {
  const store = {
    usuarios: [],
    veiculos: [],
    seq: { usuarios: 1, veiculos: 1 },
  };

  function filterRows(rows, filters, notFilters) {
    return rows.filter((row) => {
      for (const [k, v] of Object.entries(filters)) {
        if (row[k] !== v) return false;
      }
      for (const [k, v] of Object.entries(notFilters)) {
        if (row[k] === v) return false;
      }
      return true;
    });
  }

  function pick(row, cols) {
    if (!cols || cols.includes('*')) return { ...row };
    const out = {};
    for (const col of cols) out[col] = row[col];
    return out;
  }

  function db(tableName) {
    let filters = {};
    let notFilters = {};
    let selectedCols = ['*'];
    let orderCol = null;
    let orderDir = 'asc';
    let operation = 'select';
    let payload = null;
    let returningCols = null;

    const builder = {
      select(...cols) {
        selectedCols = cols.flat();
        return builder;
      },
      where(obj) {
        filters = { ...filters, ...obj };
        return builder;
      },
      andWhereNot(obj) {
        notFilters = { ...notFilters, ...obj };
        return builder;
      },
      orderBy(col, dir = 'asc') {
        orderCol = col;
        orderDir = dir;
        return builder;
      },
      insert(data) {
        operation = 'insert';
        payload = data;
        return builder;
      },
      update(data) {
        operation = 'update';
        payload = data;
        return builder;
      },
      del() {
        operation = 'del';
        return builder;
      },
      returning(cols) {
        returningCols = Array.isArray(cols) ? cols : [cols];
        return builder;
      },
      async first() {
        const rows = await builder.execute();
        return rows[0];
      },
      async execute() {
        const table = store[tableName];

        if (operation === 'insert') {
          const now = new Date().toISOString();
          const newRow = {
            id: store.seq[tableName]++,
            ...payload,
          };
          if (tableName === 'veiculos') {
            newRow.created_at = now;
            newRow.updated_at = now;
          }
          table.push(newRow);
          return [pick(newRow, returningCols || ['*'])];
        }

        if (operation === 'update') {
          const matches = filterRows(table, filters, notFilters);
          const updated = [];
          for (const row of matches) {
            for (const [k, v] of Object.entries(payload)) {
              row[k] = typeof v === 'function' ? v() : v;
            }
            updated.push(pick(row, returningCols || ['*']));
          }
          return updated;
        }

        if (operation === 'del') {
          const matches = filterRows(table, filters, notFilters);
          const matchIds = new Set(matches.map((m) => m.id));
          store[tableName] = table.filter((r) => !matchIds.has(r.id));
          return matches.map((m) => pick(m, returningCols || ['*']));
        }

        let rows = filterRows(table, filters, notFilters);
        if (orderCol) {
          rows = [...rows].sort((a, b) =>
            orderDir === 'desc' ? b[orderCol] - a[orderCol] : a[orderCol] - b[orderCol]
          );
        }
        return rows.map((r) => pick(r, selectedCols));
      },
      then(resolve, reject) {
        return builder.execute().then(resolve, reject);
      },
    };

    return builder;
  }

  db.fn = {
    now: () => () => new Date().toISOString(),
  };

  db.reset = () => {
    store.usuarios = [];
    store.veiculos = [];
    store.seq = { usuarios: 1, veiculos: 1 };
  };

  db.rawStore = store;

  return db;
}

const mockDb = createInMemoryDb();
const dbModulePath = require.resolve('../src/database/db');
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: mockDb,
};

const app = require('../src/server');

let server;
let baseUrl;

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  let reqBody;
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
    reqBody = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: reqBody,
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('API REST de Gerenciamento de Veículos com JWT', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    mockDb.reset();
  });

  describe('Cadastro e autenticação de usuários', () => {
    it('deve validar campos obrigatórios e tamanho mínimo da senha em POST /usuarios', async () => {
      const missing = await request('/usuarios', {
        method: 'POST',
        body: { nome: 'Ana', email: 'ana@teste.com' },
      });
      assert.equal(missing.status, 400);

      const shortPass = await request('/usuarios', {
        method: 'POST',
        body: { nome: 'Ana', email: 'ana@teste.com', senha: '123' },
      });
      assert.equal(shortPass.status, 400);
    });

    it('deve cadastrar usuário com senha em hash bcrypt (60 chars), retornar 201 sem senha e impedir duplicidade (409)', async () => {
      const created = await request('/usuarios', {
        method: 'POST',
        body: { nome: 'Carlos Silva', email: 'Carlos@Teste.com', senha: 'segredo123' },
      });

      assert.equal(created.status, 201);
      assert.equal(created.data.id, 1);
      assert.equal(created.data.nome, 'Carlos Silva');
      assert.equal(created.data.email, 'carlos@teste.com');
      assert.equal(created.data.level, 1);
      assert.equal(created.data.senha, undefined);

      const saved = mockDb.rawStore.usuarios[0];
      assert.notEqual(saved.senha, 'segredo123');
      assert.equal(saved.senha.length, 60);
      assert.match(saved.senha, /^\$2[aby]\$10\$/);

      const duplicate = await request('/usuarios', {
        method: 'POST',
        body: { nome: 'Outro', email: 'carlos@teste.com', senha: 'segredo123' },
      });
      assert.equal(duplicate.status, 409);
    });

    it('deve autenticar usuário em POST /login e retornar mesma resposta 401 para e-mail ou senha inválidos', async () => {
      await request('/usuarios', {
        method: 'POST',
        body: { nome: 'Admin', email: 'admin@teste.com', senha: 'admin123', level: 2 },
      });

      const missing = await request('/login', {
        method: 'POST',
        body: { email: 'admin@teste.com' },
      });
      assert.equal(missing.status, 400);

      const wrongEmail = await request('/login', {
        method: 'POST',
        body: { email: 'naoexiste@teste.com', senha: 'admin123' },
      });
      const wrongPass = await request('/login', {
        method: 'POST',
        body: { email: 'admin@teste.com', senha: 'errada' },
      });

      assert.equal(wrongEmail.status, 401);
      assert.equal(wrongPass.status, 401);
      assert.equal(wrongEmail.data.erro, 'Credenciais inválidas');
      assert.equal(wrongPass.data.erro, 'Credenciais inválidas');

      const loginOk = await request('/login', {
        method: 'POST',
        body: { email: 'admin@teste.com', senha: 'admin123' },
      });

      assert.equal(loginOk.status, 200);
      assert.equal(loginOk.data.mensagem, 'Autenticação realizada com sucesso');
      assert.ok(loginOk.data.token);

      const decoded = jwt.verify(loginOk.data.token, process.env.JWT_SECRET);
      assert.equal(decoded.id, 1);
      assert.equal(decoded.nome, 'Admin');
      assert.equal(decoded.level, 2);
    });
  });

  describe('Middleware JWT e rotas de veículos (públicas e protegidas)', () => {
    it('deve bloquear POST, PUT e DELETE /veiculos sem token ou com token inválido/expirado', async () => {
      const noToken = await request('/veiculos', {
        method: 'POST',
        body: { marca: 'Fiat', modelo: 'Uno', ano: 2020, placa: 'ABC1234' },
      });
      assert.equal(noToken.status, 401);
      assert.equal(noToken.data.erro, 'Token não informado');

      const badFormat = await request('/veiculos/1', {
        method: 'PUT',
        headers: { Authorization: 'Basic abc' },
        body: { cor: 'Azul' },
      });
      assert.equal(badFormat.status, 401);
      assert.equal(badFormat.data.erro, 'Token não informado');

      const invalidToken = await request('/veiculos/1', {
        method: 'DELETE',
        headers: { Authorization: 'Bearer token.adulterado.aqui' },
      });
      assert.equal(invalidToken.status, 401);
      assert.equal(invalidToken.data.erro, 'Token inválido ou expirado');

      const expiredToken = jwt.sign(
        { id: 1, nome: 'Teste', level: 1 },
        process.env.JWT_SECRET,
        { expiresIn: -10 }
      );
      const expiredRes = await request('/veiculos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${expiredToken}` },
        body: { marca: 'Fiat', modelo: 'Uno', ano: 2020, placa: 'ABC1234' },
      });
      assert.equal(expiredRes.status, 401);
      assert.equal(expiredRes.data.erro, 'Token inválido ou expirado');
    });

    it('deve permitir CRUD completo com token válido e leitura pública sem token', async () => {
      await request('/usuarios', {
        method: 'POST',
        body: { nome: 'Operador', email: 'op@teste.com', senha: 'senha123' },
      });
      const login = await request('/login', {
        method: 'POST',
        body: { email: 'op@teste.com', senha: 'senha123' },
      });
      const authHeader = { Authorization: `Bearer ${login.data.token}` };

      // Criar veículo (protegida)
      const created = await request('/veiculos', {
        method: 'POST',
        headers: authHeader,
        body: {
          marca: 'Toyota',
          modelo: 'Corolla',
          ano: 2023,
          placa: 'xyz9a87',
          cor: 'Prata',
          preco: 135000,
        },
      });
      assert.equal(created.status, 201);
      assert.equal(created.data.placa, 'XYZ9A87');

      // Listar e buscar por ID (públicas, sem Authorization)
      const list = await request('/veiculos');
      assert.equal(list.status, 200);
      assert.equal(list.data.length, 1);

      const byId = await request(`/veiculos/${created.data.id}`);
      assert.equal(byId.status, 200);
      assert.equal(byId.data.modelo, 'Corolla');

      // Atualizar (protegida)
      const updated = await request(`/veiculos/${created.data.id}`, {
        method: 'PUT',
        headers: authHeader,
        body: { cor: 'Preto', preco: 132000 },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.data.cor, 'Preto');

      // Excluir (protegida)
      const deleted = await request(`/veiculos/${created.data.id}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      assert.equal(deleted.status, 200);

      const afterDelete = await request(`/veiculos/${created.data.id}`);
      assert.equal(afterDelete.status, 404);
    });
  });
});
