/**
 * @project trabalho gerenciamento-veiculos2
 * @author Ryan da Silva
 */
const jwt = require('jsonwebtoken');

/**
 * Middleware de autenticação JWT.
 * Valida o cabeçalho Authorization no formato `Bearer <token>` e
 * atribui os dados decodificados a `req.usuario`.
 */
function auth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || typeof authHeader !== 'string') {
    return res.status(401).json({ erro: 'Token não informado' });
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return res.status(401).json({ erro: 'Token não informado' });
  }

  const token = parts[1];

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ erro: 'Segredo JWT não configurado no servidor' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
}

module.exports = auth;
