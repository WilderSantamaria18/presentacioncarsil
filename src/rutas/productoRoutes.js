const express = require('express');
const router = express.Router();
const productoController = require('../controladores/productoController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Aplicar middleware de autenticación y rol a todas las rutas
// Admin (1), Supervisor (3) y Vendedor (4) tienen acceso
router.use(verificarAutenticacion, verificarRol(1, 3, 4));

// Rutas para productos
router.get('/', productoController.listarProductos);
router.get('/crear', productoController.mostrarFormularioCrear);
router.post('/crear', productoController.crearProducto);
router.get('/editar/:id', productoController.mostrarFormularioEditar);
router.post('/editar/:id', productoController.actualizarProducto);
router.get('/eliminar/:id', productoController.eliminarProducto);
router.get('/activar/:id', productoController.activarProducto);

// Rutas de alertas de stock
router.get('/alertas', productoController.listarAlertas);
router.get('/api/alertas-count', productoController.contarAlertasAPI);

// Ruta API para obtener productos (para AJAX)
router.get('/api/listar', productoController.listarProductosAPI);

module.exports = router;
