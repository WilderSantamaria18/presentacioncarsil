const express = require('express');
const router = express.Router();
const proformaController = require('../controladores/proformaController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Aplicar middleware de autenticación y rol a todas las rutas
// Admin (1), Supervisor (3) y Vendedor (4) tienen acceso
router.use(verificarAutenticacion, verificarRol(1, 3, 4));

router.get('/', proformaController.list);
router.get('/nueva', proformaController.createForm);
router.post('/nueva', proformaController.create);
router.get('/:id/detalle', proformaController.detail);
router.get('/:id/editar', proformaController.editForm);
router.post('/:id/editar', proformaController.update);
router.post('/:id/eliminar', proformaController.delete);
router.post('/:id/activar', proformaController.activar);
router.post('/:id/aprobar', proformaController.aprobar);
router.post('/:id/enviar-email', proformaController.enviarEmail);

module.exports = router;
