const express = require('express');
const router = express.Router();
const asistenciaController = require('../controladores/asistenciaController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Rutas de marcado para TODOS los empleados
router.get('/marcar', verificarAutenticacion, asistenciaController.mostrarMarcado);
router.post('/marcar-entrada', verificarAutenticacion, asistenciaController.marcarEntrada);
router.post('/marcar-salida', verificarAutenticacion, asistenciaController.marcarSalida);

// Rutas de GESTIÓN de asistencia
router.get('/resumen-semanal', verificarAutenticacion, verificarRol(1, 3), asistenciaController.getResumenSemanal);
router.get('/create', verificarAutenticacion, verificarRol(1, 3), asistenciaController.createForm);
router.get('/:id/edit', verificarAutenticacion, verificarRol(1, 3), asistenciaController.editForm);
router.get('/', verificarAutenticacion, verificarRol(1, 3), asistenciaController.list);

router.post('/:id/delete', verificarAutenticacion, verificarRol(1, 3), asistenciaController.delete);
router.post('/:id', verificarAutenticacion, verificarRol(1, 3), asistenciaController.update);
router.post('/', verificarAutenticacion, verificarRol(1, 3), asistenciaController.create);

// Rutas API
router.get('/api/horas-trabajadas', verificarAutenticacion, verificarRol(1, 3), asistenciaController.getHorasTrabajadasRango);
router.post('/api/registrar-multiple', verificarAutenticacion, verificarRol(1, 3), asistenciaController.registrarMultiple);

module.exports = router;