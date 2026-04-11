const express = require('express');
const router = express.Router();
const ReporteController = require('../controladores/reporteController');
const { verificarAutenticacion, verificarRol } = require('../middleware/auth');

// Aplicar middleware de autenticación y rol a todas las rutas
// Solo Administrador (1) y Supervisor (3) pueden ver reportes (AI-008)
router.use(verificarAutenticacion, verificarRol(1, 3));

// Ruta principal de reportes
router.get('/', ReporteController.mostrarReportes);

// APIs para datos de gráficos de proformas
router.get('/api/proformas-por-mes', ReporteController.proformasPorMes);
router.get('/api/proformas-por-estado', ReporteController.proformasPorEstado);
router.get('/api/top-clientes', ReporteController.topClientesProformas);
router.get('/api/kpis', ReporteController.obtenerKPIs);
router.get('/api/proformas-por-cliente', ReporteController.proformasPorCliente);
router.get('/api/top-productos', ReporteController.topProductosProformas);
router.get('/api/top-empleados', ReporteController.topEmpleadosProformas);

// APIs para datos de ventas (nuevos endpoints)
router.get('/api/ventas-por-mes', ReporteController.ventasPorMes);
router.get('/api/top-clientes-ventas', ReporteController.topClientesVentas);
router.get('/api/comparativa-mensual', ReporteController.obtenerComparativaMensual);

// Endpoint de diagnóstico
router.get('/api/diagnostico-venta', ReporteController.diagnosticoVenta);

// Endpoints para listas recientes
router.get('/api/proformas-recientes', ReporteController.proformasRecientes);
router.get('/api/auditoria-reciente', ReporteController.auditoriaReciente);

// Endpoint para cuentas por cobrar
router.get('/api/cuentas-por-cobrar', ReporteController.cuentasPorCobrar);

module.exports = router;
