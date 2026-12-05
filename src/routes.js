/**
 * @project trabalho gerenciamento-veiculos2
 * @author Ryan da Silva
 * @description Definição das rotas públicas e protegidas da API.
 */
const express = require('express');
const controllerUsuarios = require('./controllers/controllerUsuarios');
const controllerVeiculos = require('./controllers/controllerVeiculos');
const auth = require('./middlewares/auth');

const router = express.Router();

// Rotas públicas - Usuários e Autenticação
router.post('/usuarios', controllerUsuarios.createUser);
router.post('/login', controllerUsuarios.authUser);

// Rotas públicas - Veículos (leitura)
router.get('/veiculos', controllerVeiculos.listar);
router.get('/veiculos/:id', controllerVeiculos.buscarPorId);

// Rotas protegidas - Veículos (escrita, exigem token JWT)
router.post('/veiculos', auth, controllerVeiculos.cadastro);
router.put('/veiculos/:id', auth, controllerVeiculos.atualizar);
router.delete('/veiculos/:id', auth, controllerVeiculos.excluir);

module.exports = router;
