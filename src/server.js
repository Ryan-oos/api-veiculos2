/**
 * @project trabalho gerenciamento-veiculos2
 * @author Ryan da Silva
 * @description Ponto de entrada da API REST de Gerenciamento de Veículos com JWT.
 */
require('dotenv').config();
const express = require('express');
const routes = require('./routes');

const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    mensagem: 'API REST de Gerenciamento de Veículos',
  });
});

app.use(routes);

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
  }
  return next(err);
});

app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
  });
}

module.exports = app;
