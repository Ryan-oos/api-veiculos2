/**
 * @project trabalho gerenciamento-veiculos2
 * @author Ryan da Silva
 * @description Controller de cadastro e autenticação de usuários.
 */
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../database/db');

const BCRYPT_SALT_ROUNDS = 10;

/**
 * POST /usuarios
 * Cadastra um novo usuário com senha criptografada via bcrypt.
 */
async function createUser(req, res) {
  try {
    const { nome, email, senha, level } = req.body || {};

    if (
      typeof nome !== 'string' ||
      !nome.trim() ||
      typeof email !== 'string' ||
      !email.trim() ||
      typeof senha !== 'string' ||
      !senha
    ) {
      return res.status(400).json({
        erro: 'Os campos nome, email e senha são obrigatórios',
      });
    }

    if (senha.length < 6) {
      return res.status(400).json({
        erro: 'A senha deve ter no mínimo 6 caracteres',
      });
    }

    const userLevel = level !== undefined && level !== null ? Number(level) : 1;
    if (!Number.isInteger(userLevel) || ![1, 2].includes(userLevel)) {
      return res.status(400).json({
        erro: 'O campo level deve ser 1 (usuário comum) ou 2 (administrador)',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await db('usuarios')
      .select('id')
      .where({ email: normalizedEmail })
      .first();

    if (existingUser) {
      return res.status(409).json({
        erro: 'Este e-mail já está cadastrado',
      });
    }

    const hashedPassword = await bcrypt.hash(senha, BCRYPT_SALT_ROUNDS);

    const [createdUser] = await db('usuarios')
      .insert({
        nome: nome.trim(),
        email: normalizedEmail,
        senha: hashedPassword,
        level: userLevel,
      })
      .returning(['id', 'nome', 'email', 'level']);

    return res.status(201).json(createdUser);
  } catch (err) {
    if (err && err.code === '23505') {
      return res.status(409).json({
        erro: 'Este e-mail já está cadastrado',
      });
    }
    return res.status(500).json({
      erro: 'Erro interno ao cadastrar usuário',
    });
  }
}

/**
 * POST /login
 * Autentica um usuário por e-mail e senha e gera um token JWT.
 */
async function authUser(req, res) {
  try {
    const { email, senha } = req.body || {};

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof senha !== 'string' ||
      !senha
    ) {
      return res.status(400).json({
        erro: 'Os campos email e senha são obrigatórios',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        erro: 'Segredo JWT não configurado no servidor',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const usuario = await db('usuarios')
      .select('id', 'nome', 'email', 'senha', 'level')
      .where({ email: normalizedEmail })
      .first();

    if (!usuario) {
      return res.status(401).json({
        erro: 'Credenciais inválidas',
      });
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    if (!senhaValida) {
      return res.status(401).json({
        erro: 'Credenciais inválidas',
      });
    }

    const token = jwt.sign(
      {
        id: usuario.id,
        nome: usuario.nome,
        level: usuario.level,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
      }
    );

    return res.status(200).json({
      token,
      mensagem: 'Autenticação realizada com sucesso',
    });
  } catch (err) {
    return res.status(500).json({
      erro: 'Erro interno ao autenticar usuário',
    });
  }
}

module.exports = {
  createUser,
  authUser,
};
