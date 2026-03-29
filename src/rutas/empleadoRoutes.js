const express = require('express');
const router = express.Router();
const empleadoController = require('../controladores/empleadoController'); // Asegúrate de que el archivo existe y está correctamente importado
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Aplicar middleware de autenticación y rol a todas las rutas
// Admin (1) y Supervisor (3) tienen acceso
router.use(verificarAutenticacion, verificarRol(1, 3));

// Listar empleados
router.get('/empleados', empleadoController.list);

// Mostrar formulario para crear empleado
router.get('/empleados/create', empleadoController.createForm);

// Crear empleado
router.post('/empleados', empleadoController.create);

// Mostrar formulario para editar empleado
router.get('/empleados/:id/edit', empleadoController.editForm);

// Actualizar empleado
router.put('/empleados/:id', empleadoController.update);

// Eliminar empleado
router.post('/empleados/:id/delete', empleadoController.delete);

// Activar empleado
router.post('/empleados/:id/activar', empleadoController.activar);

module.exports = router;