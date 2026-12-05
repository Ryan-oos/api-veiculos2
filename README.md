# trabalho gerenciamento-veiculos2

**Autor:** Ryan da Silva

API REST de Gerenciamento de Veículos com Autenticação JWT, desenvolvida do zero em **Node.js**, **Express**, **Knex** e **PostgreSQL**, utilizando **bcrypt** para hash de senhas e **JSON Web Token (JWT)** para autenticação e proteção das rotas de escrita.

---

## Estrutura do Projeto

```text
.
├── src/
│   ├── controllers/
│   │   ├── controllerUsuarios.js
│   │   └── controllerVeiculos.js
│   ├── database/
│   │   ├── migrations/
│   │   │   ├── 20261205000001_create_usuarios_table.js
│   │   │   └── 20261205000002_create_veiculos_table.js
│   │   ├── db.js
│   │   └── schema.sql
│   ├── middlewares/
│   │   └── auth.js
│   ├── routes.js
│   └── server.js
├── tests/
│   └── api.test.js
├── .env.example
├── .gitignore
├── knexfile.js
├── package.json
└── README.md
```

---

## Pré-requisitos e Instalação

1. **Node.js** (v18 ou superior) e **PostgreSQL** instalados.
2. Instale as dependências:

```bash
npm install
```

3. Crie um arquivo `.env` na raiz do projeto (baseado em `.env.example`, sem versionar segredos no Git):

```env
DATABASE_URL=postgres://usuario:senha@ep-seu-endpoint-pooler.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgres://usuario:senha@ep-seu-endpoint.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=coloque_aqui_um_texto_longo_e_dificil_de_adivinhar
JWT_EXPIRES_IN=1h
PORT=3000
```

4. Execute as migrations do Knex (usam `DATABASE_URL_UNPOOLED` quando disponível, conforme boas práticas do Neon):

```bash
npm run migrate
```

5. Valide o build (verificação de sintaxe) e inicie o servidor:

```bash
npm run build
npm start
```

Para desenvolvimento com recarregamento automático:

```bash
npm run dev
```

---

## Banco de Dados

### Tabela `usuarios`
| Coluna | Tipo | Restrições |
| :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` |
| `nome` | `VARCHAR(100)` | `NOT NULL` |
| `email` | `VARCHAR(150)` | `NOT NULL UNIQUE` |
| `senha` | `VARCHAR(100)` | `NOT NULL` (hash `bcrypt` de 60 caracteres) |
| `level` | `INT` | `NOT NULL DEFAULT 1` (`1` = comum, `2` = administrador) |

### Tabela `veiculos`
| Coluna | Tipo | Restrições |
| :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` |
| `marca` | `VARCHAR(80)` | `NOT NULL` |
| `modelo` | `VARCHAR(100)` | `NOT NULL` |
| `ano` | `INT` | `NOT NULL` |
| `placa` | `VARCHAR(10)` | `NOT NULL UNIQUE` |
| `cor` | `VARCHAR(50)` | Opcional |
| `preco` | `NUMERIC(12, 2)` | Opcional |
| `created_at` | `TIMESTAMPTZ` | Padrão `NOW()` |
| `updated_at` | `TIMESTAMPTZ` | Padrão `NOW()` |

---

## Tabela de Rotas

### Rotas Públicas
| Método | Rota | Controller | Descrição |
| :--- | :--- | :--- | :--- |
| `POST` | `/usuarios` | `controllerUsuarios.createUser` | Cadastra novo usuário (`nome`, `email`, `senha`, `level` opcional padrão `1`). Retorna `201` sem a senha. |
| `POST` | `/login` | `controllerUsuarios.authUser` | Autentica via `email` e `senha`, retornando token JWT (`200`) ou `401` (`"Credenciais inválidas"`). |
| `GET` | `/veiculos` | `controllerVeiculos.listar` | Lista todos os veículos cadastrados. |
| `GET` | `/veiculos/:id` | `controllerVeiculos.buscarPorId` | Retorna os dados de um veículo por ID. |

### Rotas Protegidas (exigem header `Authorization: Bearer <token>`)
| Método | Rota | Middleware | Controller | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/veiculos` | `auth` | `controllerVeiculos.cadastro` | Cadastra um novo veículo (`201`). |
| `PUT` | `/veiculos/:id` | `auth` | `controllerVeiculos.atualizar` | Atualiza os dados de um veículo existente (`200`). |
| `DELETE` | `/veiculos/:id` | `auth` | `controllerVeiculos.excluir` | Remove um veículo pelo ID (`200`). |

### Respostas do Middleware `auth`
- Ausência do cabeçalho `Authorization` ou formato diferente de `Bearer <token>`: **HTTP `401`** `{ "erro": "Token não informado" }`
- Token inválido, adulterado ou expirado: **HTTP `401`** `{ "erro": "Token inválido ou expirado" }`

---

## Testes

### 1. Suíte de Testes Automatizados

O projeto possui testes automatizados usando `node:test` para validar regras de negócio, hash `bcrypt`, geração/validação JWT, middleware `auth` e todas as rotas públicas e protegidas:

```bash
npm test
```

### 2. Exemplos de Testes Manuais (`curl`)

#### 1. Cadastrar usuário (`POST /usuarios`)
```bash
curl -X POST http://localhost:3000/usuarios \
  -H "Content-Type: application/json" \
  -d '{"nome":"Maria Souza","email":"maria@exemplo.com","senha":"minhasenha123"}'
```
Resposta esperada (`201 Created`):
```json
{
  "id": 1,
  "nome": "Maria Souza",
  "email": "maria@exemplo.com",
  "level": 1
}
```

#### 2. Realizar login e obter o JWT (`POST /login`)
```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"maria@exemplo.com","senha":"minhasenha123"}'
```
Resposta esperada (`200 OK`):
```json
{
  "token": "<jwt>",
  "mensagem": "Autenticação realizada com sucesso"
}
```

#### 3. Tentar cadastrar veículo sem token (`POST /veiculos`)
```bash
curl -X POST http://localhost:3000/veiculos \
  -H "Content-Type: application/json" \
  -d '{"marca":"Toyota","modelo":"Corolla","ano":2023,"placa":"ABC1D23","cor":"Prata","preco":135000}'
```
Resposta esperada (`401 Unauthorized`):
```json
{
  "erro": "Token não informado"
}
```

#### 4. Cadastrar veículo autenticado (`POST /veiculos`)
```bash
curl -X POST http://localhost:3000/veiculos \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <SEU_TOKEN_JWT>" \
  -d '{"marca":"Toyota","modelo":"Corolla","ano":2023,"placa":"ABC1D23","cor":"Prata","preco":135000}'
```

#### 5. Listar veículos publicamente (`GET /veiculos`)
```bash
curl http://localhost:3000/veiculos
```

#### 6. Buscar veículo por ID publicamente (`GET /veiculos/1`)
```bash
curl http://localhost:3000/veiculos/1
```

#### 7. Atualizar veículo autenticado (`PUT /veiculos/1`)
```bash
curl -X PUT http://localhost:3000/veiculos/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <SEU_TOKEN_JWT>" \
  -d '{"cor":"Preto","preco":130000}'
```

#### 8. Remover veículo autenticado (`DELETE /veiculos/1`)
```bash
curl -X DELETE http://localhost:3000/veiculos/1 \
  -H "Authorization: Bearer <SEU_TOKEN_JWT>"
```
