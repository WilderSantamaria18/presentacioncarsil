const express = require('express');
const router = express.Router();
const remuneracionController = require('../controladores/remuneracionController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Aplicar middleware de autenticación y rol a todas las rutas
// Admin (1) y Supervisor (3) tienen acceso
router.use(verificarAutenticacion, verificarRol(1, 3));

router.get('/', remuneracionController.listar);
router.get('/crear', remuneracionController.crearForm);
router.post('/crear', remuneracionController.crear);
router.get('/editar/:id', remuneracionController.editarForm);
router.post('/editar/:id', remuneracionController.editar);
router.get('/eliminar/:id', remuneracionController.eliminar);

module.exports = router;
