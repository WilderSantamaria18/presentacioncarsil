const Proforma = require('../modelos/Proforma');
const Cliente = require('../modelos/Cliente');
const Empresa = require('../modelos/Empresa');
const conexion = require('../bd/conexion');

class ReporteController {
    // Renderizar la vista principal de reportes
    static async mostrarReportes(req, res) {
        try {
            console.log('Renderizando dashboard de reportes...');

            // Verificar y actualizar proformas vencidas antes de mostrar el dashboard
            await Proforma.verificarProformasVencidas();

            // Obtener datos de la empresa para la cabecera del reporte
            const empresa = await Empresa.getById(1); // Asumimos ID 1 como principal

            // Cargar KPIs base desde FACTURA para evitar que la UI inicie en cero.
            const [kpisInicialesRows] = await conexion.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN f.Estado != 'ANULADA' THEN f.Total ELSE 0 END), 0) as totalIngresos,
                    COUNT(*) as totalFacturas,
                    COUNT(CASE WHEN f.Estado = 'PAGADA' THEN 1 END) as completadas,
                    COUNT(CASE WHEN f.Estado != 'PAGADA' AND f.Estado != 'ANULADA' THEN 1 END) as pendientes,
                    COALESCE(
                        SUM(
                            CASE
                                WHEN MONTH(f.FechaEmision) = MONTH(CURDATE())
                                 AND YEAR(f.FechaEmision) = YEAR(CURDATE())
                                 AND f.Estado != 'ANULADA'
                                THEN f.Total
                                ELSE 0
                            END
                        ),
                        0
                    ) as ingresosMes
                FROM FACTURA f
            `);

            const kpisIniciales = kpisInicialesRows[0] || {};

            res.render('reportes/dashboard', {
                user: req.session.usuario,
                empresa: empresa || {},
                kpisIniciales: {
                    totalIngresos: Number(kpisIniciales.totalIngresos) || 0,
                    totalFacturas: parseInt(kpisIniciales.totalFacturas, 10) || 0,
                    completadas: parseInt(kpisIniciales.completadas, 10) || 0,
                    pendientes: parseInt(kpisIniciales.pendientes, 10) || 0,
                    ingresosMes: Number(kpisIniciales.ingresosMes) || 0
                }
            });
        } catch (error) {
            console.error('Error al mostrar reportes:', error);
            res.status(500).send('Error interno del servidor: ' + error.message);
        }
    }

    // API: Obtener datos para gráfico de proformas por mes
    static async proformasPorMes(req, res) {
        try {
            const conexion = require('../bd/conexion');
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            // Generar condición de filtro de fechas según periodo
            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(FechaEmision) = MONTH(CURDATE()) AND YEAR(FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(FechaEmision) = YEAR(CURDATE())';
            }

            console.log('🔍 [proformasPorMes] Iniciando consulta...');

            // Consulta directa y simple
            let sql = `
                SELECT 
                    DATE_FORMAT(FechaEmision, '%Y-%m') as mes,
                    COUNT(*) as cantidad,
                    SUM(CASE WHEN Estado NOT IN ('ANULADA', 'RECHAZADA') THEN COALESCE(Total, 0) ELSE 0 END) as total_ventas
                FROM PROFORMA 
                ${whereClause || 'WHERE 1=1'}
                GROUP BY DATE_FORMAT(FechaEmision, '%Y-%m')
                ORDER BY mes ASC
            `;

            let [resultados] = await conexion.query(sql);
            console.log('✅ Datos PROFORMA obtenidos:', resultados.length, 'registros');

            // Si no hay datos en PROFORMA, intentar FACTURA
            if (!resultados || resultados.length === 0) {
                console.log('🔄 PROFORMA vacía, intentando FACTURA...');
                sql = `
                    SELECT 
                        DATE_FORMAT(FechaEmision, '%Y-%m') as mes,
                        COUNT(*) as cantidad,
                        SUM(CASE WHEN Estado != 'ANULADA' THEN COALESCE(Total, 0) ELSE 0 END) as total_ventas
                    FROM FACTURA 
                    ${whereClause || 'WHERE 1=1'}
                    GROUP BY DATE_FORMAT(FechaEmision, '%Y-%m')
                    ORDER BY mes ASC
                `;
                [resultados] = await conexion.query(sql);
                console.log('✅ Datos FACTURA obtenidos:', resultados.length, 'registros');
            }

            // Normalizar datos: convertir a números para Chart.js
            let datosNormalizados = [];
            if (resultados && resultados.length > 0) {
                datosNormalizados = resultados.map(r => ({
                    mes: r.mes || '',
                    cantidad: parseInt(r.cantidad) || 0,
                    total_ventas: parseFloat(r.total_ventas) || 0
                }));
            }

            console.log('📊 Datos finales para el gráfico:', datosNormalizados);

            // Respuesta
            res.json({
                success: true,
                data: datosNormalizados,
                count: datosNormalizados.length
            });
        } catch (error) {
            console.error('❌ ERROR en proformasPorMes:', error.message);
            res.status(500).json({
                success: false,
                message: error.message,
                data: []
            });
        }
    }

    // API: Obtener distribución de estados de proformas
    static async proformasPorEstado(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(FechaEmision) = MONTH(CURDATE()) AND YEAR(FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT 
                    Estado,
                    COUNT(*) as cantidad,
                    ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM PROFORMA ${whereClause}), 0)), 2) as porcentaje
                FROM PROFORMA 
                ${whereClause}
                GROUP BY Estado
                ORDER BY cantidad DESC
            `;

            const conexion = require('../bd/conexion');
            const [resultados] = await conexion.query(sql);

            res.json({
                success: true,
                data: resultados
            });
        } catch (error) {
            console.error('Error en proformasPorEstado:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener datos'
            });
        }
    }

    // API: Obtener top clientes con más proformas
    static async topClientesProformas(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) AND YEAR(p.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(p.FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT 
                    c.RazonSocial,
                    COUNT(p.IdProforma) as total_proformas,
                    SUM(CASE WHEN p.Estado NOT IN ('ANULADA', 'RECHAZADA') THEN p.Total ELSE 0 END) as total_ventas,
                    ROUND(AVG(CASE WHEN p.Estado NOT IN ('ANULADA', 'RECHAZADA') THEN p.Total ELSE NULL END), 2) as promedio_venta
                FROM CLIENTE c
                INNER JOIN PROFORMA p ON c.IdCliente = p.IdCliente
                ${whereClause || 'WHERE 1=1'}
                GROUP BY c.IdCliente, c.RazonSocial
                ORDER BY total_proformas DESC
                LIMIT 10
            `;

            const conexion = require('../bd/conexion');
            const [resultados] = await conexion.query(sql);

            res.json({
                success: true,
                data: resultados
            });
        } catch (error) {
            console.error('Error en topClientesProformas:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener datos'
            });
        }
    }

    // API: Obtener KPIs principales (separando proformas de ventas reales)
    static async obtenerKPIs(req, res) {
        try {
            console.log('Obteniendo KPIs separando proformas de ventas...');
            const periodo = req.query.periodo || 'todo';
            let whereClauseProforma = '';
            let whereClauseFactura = '';

            if (periodo === 'mes') {
                whereClauseProforma = 'WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) AND YEAR(p.FechaEmision) = YEAR(CURDATE())';
                whereClauseFactura = 'WHERE MONTH(f.FechaEmision) = MONTH(CURDATE()) AND YEAR(f.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClauseProforma = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
                whereClauseFactura = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClauseProforma = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
                whereClauseFactura = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClauseProforma = 'WHERE YEAR(p.FechaEmision) = YEAR(CURDATE())';
                whereClauseFactura = 'WHERE YEAR(f.FechaEmision) = YEAR(CURDATE())';
            }

            await Proforma.verificarProformasVencidas();

            const [totalProformas] = await conexion.query(`
                SELECT COUNT(*) as total
                FROM PROFORMA p
                ${whereClauseProforma || 'WHERE 1=1'}
            `);

            const [totalMontoProformasResult] = await conexion.query(`
                SELECT COALESCE(SUM(p.Total), 0) as total
                FROM PROFORMA p
                ${whereClauseProforma || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
            `);
            const totalMontoProformas = Number(totalMontoProformasResult[0].total) || 0;

            const [ingresosProformasMesResult] = await conexion.query(`
                SELECT COALESCE(SUM(p.Total), 0) as total
                FROM PROFORMA p
                WHERE MONTH(p.FechaEmision) = MONTH(CURDATE())
                  AND YEAR(p.FechaEmision) = YEAR(CURDATE())
                  AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
            `);
            const ingresosProformasMes = Number(ingresosProformasMesResult[0].total) || 0;

            const [estadisticasProformas] = await conexion.query(`
                SELECT
                    p.Estado,
                    COUNT(*) as cantidad,
                    SUM(p.Total) as total_monto
                FROM PROFORMA p
                ${whereClauseProforma || 'WHERE 1=1'}
                GROUP BY p.Estado
            `);

            const proformasPendientes = estadisticasProformas.find(e => e.Estado === 'PENDIENTE')?.cantidad || 0;
            const proformasAprobadas = estadisticasProformas.find(e => e.Estado === 'APROBADA')?.cantidad || 0;
            const proformasVencidas = estadisticasProformas.find(e => e.Estado === 'VENCIDA')?.cantidad || 0;

            const [promedioProformas] = await conexion.query(`
                SELECT ROUND(AVG(p.Total), 2) as promedio
                FROM PROFORMA p
                ${whereClauseProforma || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
            `);

            // Las ventas reales del reporte salen directamente de FACTURA.
            const [totalVentas] = await conexion.query(`
                SELECT COUNT(*) as total
                FROM FACTURA f
                ${whereClauseFactura || 'WHERE 1=1'}
            `);

            const [ventasMesResult] = await conexion.query(`
                SELECT
                    COALESCE(SUM(f.Total), 0) as ventas_mes,
                    COUNT(*) as cantidad_ventas_mes
                FROM FACTURA f
                WHERE MONTH(f.FechaEmision) = MONTH(CURDATE())
                  AND YEAR(f.FechaEmision) = YEAR(CURDATE())
                  AND f.Estado != 'ANULADA'
            `);
            const ventasMesVal = Number(ventasMesResult[0].ventas_mes) || 0;

            const [estadisticasVentas] = await conexion.query(`
                SELECT
                    COUNT(CASE WHEN f.Estado = 'PAGADA' THEN 1 END) as completadas,
                    COUNT(CASE WHEN f.Estado != 'PAGADA' AND f.Estado != 'ANULADA' THEN 1 END) as pendientes,
                    COALESCE(SUM(f.Total), 0) as total_acumulado_ventas
                FROM FACTURA f
                ${whereClauseFactura ? whereClauseFactura + ' AND' : 'WHERE'} f.Estado != 'ANULADA'
            `);

            const totalAcumuladoVal = Number(estadisticasVentas[0].total_acumulado_ventas) || 0;
            const completadasVal = parseInt(estadisticasVentas[0].completadas, 10) || 0;
            const pendientesVal = parseInt(estadisticasVentas[0].pendientes, 10) || 0;

            const [conversionData] = await conexion.query(`
                SELECT
                    COUNT(DISTINCT p.IdProforma) as proformas_con_ventas,
                    (SELECT COUNT(*) FROM PROFORMA ${whereClauseProforma}) as total_proformas
                FROM PROFORMA p
                INNER JOIN FACTURA f ON p.IdProforma = f.IdProforma
                WHERE f.Estado != 'ANULADA' ${whereClauseProforma ? 'AND ' + whereClauseProforma.replace('WHERE', '') : ''}
            `);

            const tasaConversion = conversionData[0].total_proformas > 0
                ? ((conversionData[0].proformas_con_ventas * 100) / conversionData[0].total_proformas).toFixed(2)
                : 0;

            res.json({
                success: true,
                data: {
                    totalProformas: totalProformas[0].total,
                    totalMontoProformas: totalMontoProformas,
                    ingresosProformasMes: ingresosProformasMes,
                    proformasPendientes: proformasPendientes,
                    proformasAprobadas: proformasAprobadas,
                    proformasVencidas: proformasVencidas,
                    promedioProformas: promedioProformas[0].promedio || 0,
                    totalVentas: totalVentas[0].total,
                    ventasMes: ventasMesVal,
                    cantidadVentasMes: ventasMesResult[0].cantidad_ventas_mes || 0,
                    ventasCompletadas: completadasVal,
                    ventasPendientes: pendientesVal,
                    totalVentasAcumuladas: totalAcumuladoVal,
                    tasaConversion: tasaConversion
                }
            });
        } catch (error) {
            console.error('Error en obtenerKPIs:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener KPIs: ' + error.message
            });
        }
    }

    // API: Obtener proformas por cliente (para gráfico circular)
    static async proformasPorCliente(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) AND YEAR(p.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(p.FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT 
                    c.RazonSocial as cliente,
                    COUNT(p.IdProforma) as cantidad,
                    SUM(CASE WHEN p.Estado NOT IN ('ANULADA', 'RECHAZADA') THEN p.Total ELSE 0 END) as total_ventas
                FROM CLIENTE c
                INNER JOIN PROFORMA p ON c.IdCliente = p.IdCliente
                ${whereClause || 'WHERE 1=1'}
                GROUP BY c.IdCliente, c.RazonSocial
                ORDER BY cantidad DESC
                LIMIT 8
            `;

            const conexion = require('../bd/conexion');
            const [resultados] = await conexion.query(sql);

            res.json({
                success: true,
                data: resultados
            });
        } catch (error) {
            console.error('Error en proformasPorCliente:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener datos'
            });
        }
    }

    // API: Obtener top productos por movimiento en proformas
    static async topProductosProformas(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) AND YEAR(p.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(p.FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT
                    pr.Nombre as producto,
                    SUM(dp.Cantidad) as cantidad_total,
                    COUNT(DISTINCT p.IdProforma) as total_proformas,
                    COALESCE(SUM(dp.Total), 0) as total_ventas
                FROM DETALLE_PROFORMA dp
                INNER JOIN PROFORMA p ON p.IdProforma = dp.IdProforma
                INNER JOIN PRODUCTO pr ON pr.IdProducto = dp.IdProducto
                ${whereClause || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
                GROUP BY pr.IdProducto, pr.Nombre
                ORDER BY cantidad_total DESC, total_ventas DESC
                LIMIT 10
            `;

            const [resultados] = await conexion.query(sql);
            const datosNormalizados = resultados.map(r => ({
                producto: r.producto,
                cantidad_total: Number(r.cantidad_total) || 0,
                total_proformas: parseInt(r.total_proformas, 10) || 0,
                total_ventas: Number(r.total_ventas) || 0
            }));

            res.json({
                success: true,
                data: datosNormalizados
            });
        } catch (error) {
            console.error('Error en topProductosProformas:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener top productos'
            });
        }
    }

    // API: Obtener top empleados por proformas emitidas
    static async topEmpleadosProformas(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) AND YEAR(p.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(p.FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT
                    CONCAT(u.Nombres, ' ', u.Apellidos) as empleado,
                    COUNT(p.IdProforma) as total_proformas,
                    COALESCE(SUM(p.Total), 0) as total_ventas,
                    ROUND(AVG(p.Total), 2) as promedio_venta
                FROM EMPLEADO e
                INNER JOIN USUARIO u ON u.IdUsuario = e.IdUsuario
                INNER JOIN PROFORMA p ON p.IdUsuario = e.IdUsuario
                ${whereClause || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
                GROUP BY e.IdEmpleado, u.Nombres, u.Apellidos
                ORDER BY total_proformas DESC, total_ventas DESC
                LIMIT 10
            `;

            const [resultados] = await conexion.query(sql);
            const datosNormalizados = resultados.map(r => ({
                empleado: r.empleado,
                total_proformas: parseInt(r.total_proformas, 10) || 0,
                total_ventas: Number(r.total_ventas) || 0,
                promedio_venta: Number(r.promedio_venta) || 0
            }));

            res.json({
                success: true,
                data: datosNormalizados
            });
        } catch (error) {
            console.error('Error en topEmpleadosProformas:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener top empleados'
            });
        }
    }

    // NUEVO ENDPOINT: Obtener datos de ventas mensuales
    static async ventasPorMes(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(f.FechaEmision) = MONTH(CURDATE()) AND YEAR(f.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(f.FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT
                    DATE_FORMAT(f.FechaEmision, '%Y-%m') as mes,
                    COUNT(*) as cantidad,
                    COALESCE(SUM(CASE WHEN f.Estado != 'ANULADA' THEN f.Total ELSE 0 END), 0) as total_ventas
                FROM FACTURA f
                ${whereClause || 'WHERE 1=1'}
                GROUP BY DATE_FORMAT(f.FechaEmision, '%Y-%m')
                ORDER BY mes ASC
            `;

            const [resultados] = await conexion.query(sql);

            const datosNormalizados = resultados.map(r => ({
                mes: r.mes,
                cantidad: parseInt(r.cantidad, 10) || 0,
                total_ventas: Number(r.total_ventas) || 0
            }));

            res.json({
                success: true,
                data: datosNormalizados
            });
        } catch (error) {
            console.error('Error en ventasPorMes:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener datos de ventas: ' + error.message
            });
        }
    }

    // NUEVO ENDPOINT: Obtener top clientes con más ventas
    static async topClientesVentas(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(f.FechaEmision) = MONTH(CURDATE()) AND YEAR(f.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(f.FechaEmision) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT 
                    c.RazonSocial,
                    COUNT(f.IdFactura) as total_ventas,
                    COALESCE(SUM(CASE WHEN f.Estado != 'ANULADA' THEN f.Total ELSE 0 END), 0) as total_monto,
                    ROUND(AVG(CASE WHEN f.Estado != 'ANULADA' THEN f.Total ELSE NULL END), 2) as promedio_venta
                FROM CLIENTE c
                INNER JOIN FACTURA f ON c.IdCliente = f.IdCliente
                ${whereClause || 'WHERE 1=1'}
                GROUP BY c.IdCliente, c.RazonSocial
                ORDER BY total_monto DESC
                LIMIT 10
            `;

            const [resultados] = await conexion.query(sql);
            
            // Normalizar resultados para asegurar tipos de datos correctos
            const datosNormalizados = resultados.map(r => ({
                RazonSocial: r.RazonSocial,
                total_ventas: parseInt(r.total_ventas, 10) || 0,
                total_monto: Number(r.total_monto) || 0,
                promedio_venta: Number(r.promedio_venta) || 0
            }));

            res.json({
                success: true,
                data: datosNormalizados
            });
        } catch (error) {
            console.error('Error en topClientesVentas:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener datos de ventas por cliente: ' + error.message
            });
        }
    }

    // NUEVO ENDPOINT: Diagnóstico directo de la tabla VENTA
    static async diagnosticoVenta(req, res) {
        try {
            console.log('=== INICIANDO DIAGNÓSTICO COMPLETO DE VENTA ===');
            const resultados = {};

            // 1. Verificar si la tabla existe y su estructura
            const [tablas] = await conexion.query("SHOW TABLES LIKE 'VENTA'");
            resultados.tablaExiste = tablas.length > 0;

            if (resultados.tablaExiste) {
                const [columnas] = await conexion.query("DESCRIBE VENTA");
                resultados.estructura = columnas;
            }

            // 2. Verificar triggers existentes
            const [triggers] = await conexion.query("SHOW TRIGGERS WHERE `Table` = 'FACTURA'");
            resultados.triggers = triggers;

            // 3. Verificar total de registros en VENTA
            const [totalVenta] = await conexion.query("SELECT COUNT(*) as total FROM VENTA");
            resultados.totalRegistros = totalVenta[0].total;

            // 4. Verificar total de facturas
            const [totalFacturas] = await conexion.query("SELECT COUNT(*) as total FROM FACTURA");
            resultados.totalFacturas = totalFacturas[0].total;

            // 5. Verificar facturas sin registro en VENTA
            const [faltantes] = await conexion.query(`
                SELECT COUNT(*) as total FROM FACTURA f
                LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura
                WHERE v.IdVenta IS NULL
            `);
            resultados.facturasSinVenta = faltantes[0].total;

            // 6. Muestra de registros
            if (resultados.totalRegistros > 0) {
                const [muestra] = await conexion.query("SELECT * FROM VENTA LIMIT 10");
                resultados.muestraVentas = muestra;
            }

            // 7. Verificar distribución por mes
            const [distribucionMeses] = await conexion.query(`
                SELECT 
                    DATE_FORMAT(FechaVenta, '%Y-%m') as mes,
                    COUNT(*) as cantidad,
                    SUM(Total) as total_ventas
                FROM VENTA 
                GROUP BY DATE_FORMAT(FechaVenta, '%Y-%m')
                ORDER BY mes ASC
            `);
            resultados.distribucionMeses = distribucionMeses;

            // 8. Verificar ventas por cliente
            const [ventasPorCliente] = await conexion.query(`
                SELECT 
                    c.IdCliente,
                    c.RazonSocial,
                    COUNT(v.IdVenta) as cantidad,
                    SUM(v.Total) as total
                FROM CLIENTE c
                INNER JOIN FACTURA f ON c.IdCliente = f.IdCliente
                INNER JOIN VENTA v ON f.IdFactura = v.IdFactura
                GROUP BY c.IdCliente, c.RazonSocial
                ORDER BY total DESC
                LIMIT 10
            `);
            resultados.ventasPorCliente = ventasPorCliente;

            // 9. Incluir la fecha y hora actual
            resultados.fechaHoraDiagnostico = new Date().toISOString();

            console.log('=== FIN DIAGNÓSTICO COMPLETO DE VENTA ===');

            res.json({
                success: true,
                diagnostico: resultados
            });
        } catch (error) {
            console.error('Error en diagnósticoVenta:', error);
            res.status(500).json({
                success: false,
                message: 'Error al realizar diagnóstico: ' + error.message
            });
        }
    }

    // NUEVO ENDPOINT: Obtener proformas vencidas/no vendidas
    static async proformasVencidas(req, res) {
        try {
            console.log('Obteniendo proformas vencidas...');

            // Verificar y actualizar proformas vencidas
            await Proforma.verificarProformasVencidas();

            // Obtener proformas vencidas
            const proformasVencidas = await Proforma.obtenerProformasVencidas();

            console.log(`Proformas vencidas encontradas: ${proformasVencidas.length}`);

            res.json({
                success: true,
                data: proformasVencidas.map(proforma => ({
                    IdProforma: proforma.IdProforma,
                    Codigo: proforma.Codigo,
                    ClienteNombre: proforma.ClienteNombre,
                    FechaEmision: proforma.FechaEmision,
                    Total: proforma.Total,
                    Estado: proforma.Estado,
                    ValidezOferta: proforma.ValidezOferta,
                    DiasTranscurridos: proforma.DiasTranscurridos,
                    DiasVencidos: Math.max(0, proforma.DiasTranscurridos - proforma.ValidezOferta)
                }))
            });
        } catch (error) {
            console.error('Error en proformasVencidas:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener proformas vencidas: ' + error.message
            });
        }
    }

    // NUEVO ENDPOINT: Obtener estadísticas de proformas por estado (incluyendo vencidas)
    static async estadisticasProformas(req, res) {
        try {
            console.log('Obteniendo estadísticas de proformas...');

            // Verificar y actualizar proformas vencidas
            await Proforma.verificarProformasVencidas();

            // Obtener estadísticas por estado
            const estadisticas = await Proforma.obtenerEstadisticasEstados();

            console.log('Estadísticas de proformas:', estadisticas);

            res.json({
                success: true,
                data: estadisticas
            });
        } catch (error) {
            console.error('Error en estadisticasProformas:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener estadísticas de proformas: ' + error.message
            });
        }
    }

    // API: Obtener proformas recientes
    static async proformasRecientes(req, res) {
        try {
            const sql = `
                SELECT p.IdProforma, p.Codigo, p.FechaEmision, p.Total, p.Estado,
                       COALESCE(c.RazonSocial, 'Sin cliente') as ClienteNombre
                FROM PROFORMA p
                LEFT JOIN CLIENTE c ON p.IdCliente = c.IdCliente
                ORDER BY p.FechaRegistro DESC
                LIMIT 10
            `;
            const [resultados] = await conexion.query(sql);
            res.json({ success: true, data: resultados });
        } catch (error) {
            console.error('Error en proformasRecientes:', error);
            res.status(500).json({ success: false, message: 'Error al obtener proformas' });
        }
    }

    // API: Obtener auditoría reciente
    static async auditoriaReciente(req, res) {
        try {
            const Auditoria = require('../modelos/Auditoria');
            const registros = await Auditoria.listarRecientes(10);
            res.json({ success: true, data: registros });
        } catch (error) {
            console.error('Error en auditoriaReciente:', error);
            res.status(500).json({ success: false, message: 'Error al obtener auditoría' });
        }
    }

    // API: Cuentas por Cobrar - Facturas pendientes y vencidas agrupadas por cliente
    static async cuentasPorCobrar(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let wherePeriodo = '';

            if (periodo === 'mes') {
                wherePeriodo = 'AND MONTH(FechaEmision) = MONTH(CURDATE()) AND YEAR(FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                wherePeriodo = 'AND FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                wherePeriodo = 'AND FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                wherePeriodo = 'AND YEAR(FechaEmision) = YEAR(CURDATE())';
            }

            // Resumen general
            const [resumen] = await conexion.query(`
                SELECT 
                    COUNT(*) as totalFacturas,
                    COALESCE(SUM(Total), 0) as montoTotal,
                    COUNT(CASE WHEN FechaVencimiento < CURDATE() THEN 1 END) as totalVencidas,
                    COALESCE(SUM(CASE WHEN FechaVencimiento < CURDATE() THEN Total END), 0) as montoVencido,
                    COUNT(CASE WHEN FechaVencimiento >= CURDATE() THEN 1 END) as totalPendientes,
                    COALESCE(SUM(CASE WHEN FechaVencimiento >= CURDATE() THEN Total END), 0) as montoPendiente
                FROM FACTURA
                WHERE Estado NOT IN ('PAGADA', 'ANULADA') ${wherePeriodo}
            `);

            // Detalle por cliente
            const [porCliente] = await conexion.query(`
                SELECT 
                    c.IdCliente,
                    c.RazonSocial,
                    COUNT(f.IdFactura) as cantidadFacturas,
                    COALESCE(SUM(f.Total), 0) as montoTotal,
                    COUNT(CASE WHEN f.FechaVencimiento < CURDATE() THEN 1 END) as facturasVencidas,
                    COALESCE(SUM(CASE WHEN f.FechaVencimiento < CURDATE() THEN f.Total END), 0) as montoVencido
                FROM FACTURA f
                INNER JOIN CLIENTE c ON f.IdCliente = c.IdCliente
                WHERE f.Estado NOT IN ('PAGADA', 'ANULADA') ${wherePeriodo.replace('FechaEmision', 'f.FechaEmision')}
                GROUP BY c.IdCliente, c.RazonSocial
                ORDER BY montoTotal DESC
            `);

            // Detalle de facturas individuales
            const [facturas] = await conexion.query(`
                SELECT 
                    f.IdFactura,
                    f.Codigo,
                    c.RazonSocial,
                    f.FechaEmision,
                    f.FechaVencimiento,
                    f.Total,
                    f.Estado,
                    CASE 
                        WHEN f.FechaVencimiento < CURDATE() THEN DATEDIFF(CURDATE(), f.FechaVencimiento)
                        ELSE 0
                    END as diasVencido
                FROM FACTURA f
                INNER JOIN CLIENTE c ON f.IdCliente = c.IdCliente
                WHERE f.Estado NOT IN ('PAGADA', 'ANULADA') ${wherePeriodo.replace('FechaEmision', 'f.FechaEmision')}
                ORDER BY f.FechaVencimiento ASC
                LIMIT 50
            `);

            res.json({
                success: true,
                data: {
                    resumen: resumen[0],
                    porCliente: porCliente,
                    facturas: facturas
                }
            });
        } catch (error) {
            console.error('Error en cuentasPorCobrar:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener cuentas por cobrar: ' + error.message
            });
        }
    }
    // NUEVO: Obtener comparativa mensual de Proformas Aprobadas vs Ventas Reales
    static async obtenerComparativaMensual(req, res) {
        try {
            const periodo = req.query.periodo || 'todo';
            let whereClauseProforma = '';
            let whereClauseFactura = '';

            if (periodo === 'mes') {
                whereClauseProforma = 'WHERE MONTH(FechaEmision) = MONTH(CURDATE()) AND YEAR(FechaEmision) = YEAR(CURDATE())';
                whereClauseFactura = 'WHERE MONTH(FechaEmision) = MONTH(CURDATE()) AND YEAR(FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClauseProforma = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
                whereClauseFactura = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClauseProforma = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
                whereClauseFactura = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClauseProforma = 'WHERE YEAR(FechaEmision) = YEAR(CURDATE())';
                whereClauseFactura = 'WHERE YEAR(FechaEmision) = YEAR(CURDATE())';
            }

            const formatoPeriodo = periodo === 'mes' ? '%Y-%m-%d' : '%Y-%m';

            // 1. Obtener proformas aprobadas por periodo
            const sqlProformas = `
                SELECT 
                    DATE_FORMAT(FechaEmision, '${formatoPeriodo}') as mes,
                    COUNT(*) as cantidad_aprobadas
                FROM PROFORMA
                ${whereClauseProforma || 'WHERE 1=1'} AND Estado IN ('APROBADA', 'CONVERTIDA')
                GROUP BY mes
                ORDER BY mes ASC
            `;

            // 2. Obtener ventas por periodo
            const sqlVentas = `
                SELECT 
                    DATE_FORMAT(FechaEmision, '${formatoPeriodo}') as mes,
                    COUNT(*) as cantidad_ventas,
                    SUM(COALESCE(Total, 0)) as total_monto
                FROM FACTURA
                ${whereClauseFactura || 'WHERE 1=1'} AND Estado != 'ANULADA'
                GROUP BY mes
                ORDER BY mes ASC
            `;

            const [resProformas] = await conexion.query(sqlProformas);
            const [resVentas] = await conexion.query(sqlVentas);

            // Combinar resultados por mes
            const mesesSet = new Set([
                ...resProformas.map(p => p.mes),
                ...resVentas.map(v => v.mes)
            ]);

            const comparativa = Array.from(mesesSet).sort().map(mes => {
                const p = resProformas.find(item => item.mes === mes);
                const v = resVentas.find(item => item.mes === mes);
                return {
                    mes,
                    proformas_aprobadas: p ? parseInt(p.cantidad_aprobadas) : 0,
                    ventas_realizadas: v ? parseInt(v.cantidad_ventas) : 0,
                    total_ingresos: v ? parseFloat(v.total_monto) : 0
                };
            });

            res.json({
                success: true,
                data: comparativa
            });
        } catch (error) {
            console.error('Error en obtenerComparativaMensual:', error);
            res.status(500).json({ success: false, message: error.message });
        }
    }
}

module.exports = ReporteController;
