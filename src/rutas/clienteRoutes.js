const express = require('express');
const router = express.Router();
const clienteController = require('../controladores/clienteController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Aplicar middleware de autenticación y rol a todas las rutas
// Admin (1), Supervisor (3) y Vendedor (4) tienen acceso
router.use(verificarAutenticacion, verificarRol(1, 3, 4));

// Rutas para clientes
router.get('/', clienteController.listarClientes);
router.get('/crear', clienteController.mostrarFormularioCrear);
router.post('/crear', clienteController.crearCliente);
router.get('/editar/:id', clienteController.mostrarFormularioEditar);
router.post('/editar/:id', clienteController.actualizarCliente);
router.get('/eliminar/:id', clienteController.eliminarCliente);
router.get('/activar/:id', clienteController.activarCliente);

module.exports = router;