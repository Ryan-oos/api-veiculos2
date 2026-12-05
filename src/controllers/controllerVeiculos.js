/**
 * @project trabalho gerenciamento-veiculos2
 * @author Ryan da Silva
 * @description Controller CRUD de veículos.
 */
const db = require('../database/db');

function parsePositiveId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateAno(rawAno) {
  const ano = Number(rawAno);
  const maxYear = new Date().getFullYear() + 2;
  return Number.isInteger(ano) && ano >= 1886 && ano <= maxYear ? ano : null;
}

function validatePreco(rawPreco) {
  if (rawPreco === undefined || rawPreco === null || rawPreco === '') {
    return { valid: true, value: null };
  }
  const preco = Number(rawPreco);
  if (Number.isNaN(preco) || preco < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: preco };
}

/**
 * GET /veiculos
 * Lista todos os veículos cadastrados (rota pública).
 */
async function listar(req, res) {
  try {
    const veiculos = await db('veiculos').select('*').orderBy('id', 'asc');
    return res.status(200).json(veiculos);
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno ao listar veículos' });
  }
}

/**
 * GET /veiculos/:id
 * Retorna os detalhes de um veículo pelo ID (rota pública).
 */
async function buscarPorId(req, res) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID de veículo inválido' });
    }

    const veiculo = await db('veiculos').where({ id }).first();
    if (!veiculo) {
      return res.status(404).json({ erro: 'Veículo não encontrado' });
    }

    return res.status(200).json(veiculo);
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno ao buscar veículo' });
  }
}

/**
 * POST /veiculos
 * Cadastra um novo veículo (rota protegida por JWT).
 */
async function cadastro(req, res) {
  try {
    const { marca, modelo, ano, placa, cor, preco } = req.body || {};

    if (
      typeof marca !== 'string' ||
      !marca.trim() ||
      typeof modelo !== 'string' ||
      !modelo.trim() ||
      ano === undefined ||
      ano === null ||
      typeof placa !== 'string' ||
      !placa.trim()
    ) {
      return res.status(400).json({
        erro: 'Os campos marca, modelo, ano e placa são obrigatórios',
      });
    }

    const anoValido = validateAno(ano);
    if (!anoValido) {
      return res.status(400).json({ erro: 'Ano do veículo inválido' });
    }

    const precoCheck = validatePreco(preco);
    if (!precoCheck.valid) {
      return res.status(400).json({ erro: 'Preço do veículo inválido' });
    }

    const normalizedPlaca = placa.trim().toUpperCase();

    const existing = await db('veiculos')
      .select('id')
      .where({ placa: normalizedPlaca })
      .first();

    if (existing) {
      return res.status(409).json({ erro: 'Já existe um veículo cadastrado com esta placa' });
    }

    const [created] = await db('veiculos')
      .insert({
        marca: marca.trim(),
        modelo: modelo.trim(),
        ano: anoValido,
        placa: normalizedPlaca,
        cor: typeof cor === 'string' && cor.trim() ? cor.trim() : null,
        preco: precoCheck.value,
      })
      .returning('*');

    return res.status(201).json(created);
  } catch (err) {
    if (err && err.code === '23505') {
      return res.status(409).json({ erro: 'Já existe um veículo cadastrado com esta placa' });
    }
    return res.status(500).json({ erro: 'Erro interno ao cadastrar veículo' });
  }
}

/**
 * PUT /veiculos/:id
 * Atualiza os dados de um veículo existente (rota protegida por JWT).
 */
async function atualizar(req, res) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID de veículo inválido' });
    }

    const existing = await db('veiculos').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ erro: 'Veículo não encontrado' });
    }

    const { marca, modelo, ano, placa, cor, preco } = req.body || {};
    const updates = {};

    if (marca !== undefined) {
      if (typeof marca !== 'string' || !marca.trim()) {
        return res.status(400).json({ erro: 'Marca inválida' });
      }
      updates.marca = marca.trim();
    }

    if (modelo !== undefined) {
      if (typeof modelo !== 'string' || !modelo.trim()) {
        return res.status(400).json({ erro: 'Modelo inválido' });
      }
      updates.modelo = modelo.trim();
    }

    if (ano !== undefined) {
      const anoValido = validateAno(ano);
      if (!anoValido) {
        return res.status(400).json({ erro: 'Ano do veículo inválido' });
      }
      updates.ano = anoValido;
    }

    if (placa !== undefined) {
      if (typeof placa !== 'string' || !placa.trim()) {
        return res.status(400).json({ erro: 'Placa inválida' });
      }
      const normalizedPlaca = placa.trim().toUpperCase();
      const duplicate = await db('veiculos')
        .select('id')
        .where({ placa: normalizedPlaca })
        .andWhereNot({ id })
        .first();
      if (duplicate) {
        return res.status(409).json({ erro: 'Já existe um veículo cadastrado com esta placa' });
      }
      updates.placa = normalizedPlaca;
    }

    if (cor !== undefined) {
      updates.cor = typeof cor === 'string' && cor.trim() ? cor.trim() : null;
    }

    if (preco !== undefined) {
      const precoCheck = validatePreco(preco);
      if (!precoCheck.valid) {
        return res.status(400).json({ erro: 'Preço do veículo inválido' });
      }
      updates.preco = precoCheck.value;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ erro: 'Nenhum campo válido informado para atualização' });
    }

    updates.updated_at = db.fn.now();

    const [updated] = await db('veiculos')
      .where({ id })
      .update(updates)
      .returning('*');

    return res.status(200).json(updated);
  } catch (err) {
    if (err && err.code === '23505') {
      return res.status(409).json({ erro: 'Já existe um veículo cadastrado com esta placa' });
    }
    return res.status(500).json({ erro: 'Erro interno ao atualizar veículo' });
  }
}

/**
 * DELETE /veiculos/:id
 * Remove um veículo pelo ID (rota protegida por JWT).
 */
async function excluir(req, res) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID de veículo inválido' });
    }

    const removed = await db('veiculos').where({ id }).del().returning('id');
    if (!removed || removed.length === 0) {
      return res.status(404).json({ erro: 'Veículo não encontrado' });
    }

    return res.status(200).json({ mensagem: 'Veículo removido com sucesso' });
  } catch (err) {
    return res.status(500).json({ erro: 'Erro interno ao remover veículo' });
  }
}

module.exports = {
  listar,
  buscarPorId,
  cadastro,
  atualizar,
  excluir,
};
