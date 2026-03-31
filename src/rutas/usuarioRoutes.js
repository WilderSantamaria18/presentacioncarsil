const express = require('express');
const router = express.Router();
const usuarioController = require('../controladores/usuarioController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth'); // Importar middleware de autenticación

// Aplicar middleware de autenticación y verificación de rol (Solo Administrador)
router.use('/', verificarAutenticacion, verificarRol(1)); // IdRol 1 = Administrador

router.get('/', usuarioController.listarUsuarios);
router.get('/crear', usuarioController.mostrarFormularioCrear);
router.post('/crear', usuarioController.crearUsuario);
router.get('/editar/:id', usuarioController.mostrarFormularioEditar);
router.put('/editar/:id', usuarioController.actualizarUsuario);
router.post('/eliminar/:id', usuarioController.eliminarUsuario);
router.post('/activar/:id', usuarioController.activarUsuario);

module.exports = router;