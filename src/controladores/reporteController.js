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

            res.render('reportes/dashboard', {
                user: req.session.usuario,
                empresa: empresa || {}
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
                    SUM(COALESCE(Total, 0)) as total_ventas
                FROM PROFORMA 
                ${whereClause || 'WHERE 1=1'} AND Estado NOT IN ('ANULADA', 'RECHAZADA')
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
                        SUM(COALESCE(Total, 0)) as total_ventas
                    FROM FACTURA 
                    ${whereClause || 'WHERE 1=1'} AND Estado != 'ANULADA'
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
                    SUM(p.Total) as total_ventas,
                    ROUND(AVG(p.Total), 2) as promedio_venta
                FROM CLIENTE c
                INNER JOIN PROFORMA p ON c.IdCliente = p.IdCliente
                ${whereClause || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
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
            let whereClauseVenta = '';
            let whereClauseFactura = '';

            // Generar condición de filtro de fechas según periodo
            if (periodo === 'mes') {
                whereClauseProforma = 'WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) AND YEAR(p.FechaEmision) = YEAR(CURDATE())';
                whereClauseVenta = 'WHERE MONTH(v.FechaVenta) = MONTH(CURDATE()) AND YEAR(v.FechaVenta) = YEAR(CURDATE())';
                whereClauseFactura = 'WHERE MONTH(f.FechaEmision) = MONTH(CURDATE()) AND YEAR(f.FechaEmision) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClauseProforma = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
                whereClauseVenta = 'WHERE v.FechaVenta >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
                whereClauseFactura = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClauseProforma = 'WHERE p.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
                whereClauseVenta = 'WHERE v.FechaVenta >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
                whereClauseFactura = 'WHERE f.FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClauseProforma = 'WHERE YEAR(p.FechaEmision) = YEAR(CURDATE())';
                whereClauseVenta = 'WHERE YEAR(v.FechaVenta) = YEAR(CURDATE())';
                whereClauseFactura = 'WHERE YEAR(f.FechaEmision) = YEAR(CURDATE())';
            }

            // Verificar y actualizar proformas vencidas
            await Proforma.verificarProformasVencidas();

            // === MÉTRICAS DE PROFORMAS (posibles ventas) ===

            // Total de proformas
            const [totalProformas] = await conexion.query(`SELECT COUNT(*) as total FROM PROFORMA p ${whereClauseProforma || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')`);
            console.log('Total proformas:', totalProformas[0].total);

            // Sumatoria de montos de proformas filtradas por periodo
            const [totalMontoProformasResult] = await conexion.query(`
                SELECT COALESCE(SUM(p.Total), 0) as total 
                FROM PROFORMA p 
                ${whereClauseProforma || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
            `);
            const totalMontoProformas = totalMontoProformasResult[0].total;

            // Sumatoria de proformas de este mes actual (para tendencia)
            const [ingresosProformasMesResult] = await conexion.query(`
                SELECT COALESCE(SUM(p.Total), 0) as total 
                FROM PROFORMA p 
                WHERE MONTH(p.FechaEmision) = MONTH(CURDATE()) 
                AND YEAR(p.FechaEmision) = YEAR(CURDATE())
                AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
            `);
            const ingresosProformasMes = ingresosProformasMesResult[0].total;

            // Proformas por estado
            const [estadisticasProformas] = await conexion.query(`
                SELECT 
                    p.Estado,
                    COUNT(*) as cantidad,
                    SUM(p.Total) as total_monto
                FROM PROFORMA p
                ${whereClauseProforma}
                GROUP BY p.Estado
            `);

            // Procesar estadísticas de proformas
            const proformasPendientes = estadisticasProformas.find(e => e.Estado === 'PENDIENTE')?.cantidad || 0;
            const proformasAprobadas = estadisticasProformas.find(e => e.Estado === 'APROBADA')?.cantidad || 0;
            const proformasVencidas = estadisticasProformas.find(e => e.Estado === 'VENCIDA')?.cantidad || 0;
            const proformasConvertidas = estadisticasProformas.find(e => e.Estado === 'CONVERTIDA')?.cantidad || 0;

            // Valor promedio de proformas
            const [promedioProformas] = await conexion.query(`SELECT ROUND(AVG(p.Total), 2) as promedio FROM PROFORMA p ${whereClauseProforma || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')`);
            console.log('Promedio proformas:', promedioProformas[0].promedio);

            // === MÉTRICAS DE VENTAS REALES (desde facturas) ===

            // Verificar si hay datos en VENTA, si no hay, intentar inicializarlos desde FACTURA
            const [verificacionVenta] = await conexion.query('SELECT COUNT(*) as total FROM VENTA v');
            console.log('Total registros en VENTA:', verificacionVenta[0].total);

            if (verificacionVenta[0].total === 0) {
                console.log('Inicializando registros de VENTA desde FACTURA...');
                const [facturas] = await conexion.query('SELECT COUNT(*) as total FROM FACTURA f');

                if (facturas[0].total > 0) {
                    // Insertar registros en VENTA basados en las facturas existentes
                    await conexion.query(`
                        INSERT INTO VENTA (IdFactura, FechaVenta, Total, Estado)
                        SELECT 
                            f.IdFactura, 
                            f.FechaEmision, 
                            f.Total, 
                            CASE WHEN f.Estado = 'PAGADA' THEN 'COMPLETADA' ELSE f.Estado END
                        FROM FACTURA f
                        LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura
                        WHERE v.IdVenta IS NULL
                    `);
                    console.log('Registros de VENTA inicializados desde FACTURA');
                }
            }

            // Total de ventas reales (filtrado)
            const [totalVentas] = await conexion.query(`SELECT COUNT(*) as total FROM VENTA v ${whereClauseVenta || 'WHERE 1=1'} AND v.Estado != 'ANULADA'`);

            // Ventas del mes actual (ventas reales) independientemente del filtro general, para el "Trend"
            // Ventas del mes actual (ventas reales)
            const [ventasMesResult] = await conexion.query(`
                SELECT 
                    COALESCE(SUM(v.Total), 0) as ventas_mes,
                    COUNT(*) as cantidad_ventas_mes
                FROM VENTA v
                WHERE MONTH(v.FechaVenta) = MONTH(CURDATE()) 
                AND YEAR(v.FechaVenta) = YEAR(CURDATE())
                AND v.Estado != 'ANULADA'
            `);
            const ventasMesVal = parseFloat(ventasMesResult[0].ventas_mes) || 0;
            console.log('✓ Ventas del mes calculadas:', ventasMesVal);

            // Ventas acumuladas totales (filtradas por periodo)
            const sqlEstadisticasVenta = `
                SELECT 
                    COUNT(CASE WHEN v.Estado = 'COMPLETADA' THEN 1 END) as completadas,
                    COUNT(CASE WHEN v.Estado != 'COMPLETADA' AND v.Estado != 'ANULADA' THEN 1 END) as pendientes,
                    COALESCE(SUM(CAST(v.Total AS DECIMAL(12,2))), 0) as total_acumulado_ventas
                FROM VENTA v
                ${whereClauseVenta ? whereClauseVenta + ' AND' : 'WHERE'} v.Estado != 'ANULADA'
            `;
            const [estadisticasVentas] = await conexion.query(sqlEstadisticasVenta);
            const totalAcumuladoVal = parseFloat(estadisticasVentas[0].total_acumulado_ventas) || 0;
            
            console.log('✓ [DEBUG] Cálculo Acumulado Venta:', {
                sql: sqlEstadisticasVenta.trim(),
                valorRetornado: estadisticasVentas[0].total_acumulado_ventas,
                valorParseado: totalAcumuladoVal
            });

            // Tasa de conversión (proformas que se convirtieron en ventas)
            const [conversionData] = await conexion.query(`
                SELECT 
                    COUNT(DISTINCT p.IdProforma) as proformas_con_ventas,
                    (SELECT COUNT(*) FROM PROFORMA WHERE Estado NOT IN ('ANULADA', 'RECHAZADA')) as total_proformas
                FROM PROFORMA p
                INNER JOIN FACTURA f ON p.IdProforma = f.IdProforma
                INNER JOIN VENTA v ON f.IdFactura = v.IdFactura
                WHERE v.Estado != 'ANULADA' AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
            `);

            const tasaConversion = conversionData[0].total_proformas > 0 ?
                ((conversionData[0].proformas_con_ventas * 100) / conversionData[0].total_proformas).toFixed(2) : 0;

            console.log('Estadísticas compiladas:', {
                proformas: {
                    total: totalProformas[0].total,
                    montoTotal: totalMontoProformas,
                    pendientes: proformasPendientes,
                    aprobadas: proformasAprobadas,
                    vencidas: proformasVencidas,
                    convertidas: proformasConvertidas
                },
                ventas: {
                    total: totalVentas[0].total,
                    completadas: estadisticasVentas[0].completadas,
                    montoFacturado: estadisticasVentas[0].total_acumulado_ventas
                },
                conversion: tasaConversion
            });

            res.json({
                success: true,
                data: {
                    // Métricas de proformas (Actividad solicitada)
                    totalProformas: totalProformas[0].total,
                    totalMontoProformas: totalMontoProformas,
                    ingresosProformasMes: ingresosProformasMes,
                    proformasPendientes: proformasPendientes,
                    proformasAprobadas: proformasAprobadas,
                    proformasVencidas: proformasVencidas,
                    promedioProformas: promedioProformas[0].promedio || 0,

                    // Métricas de ventas reales (Facturación)
                    totalVentas: totalVentas[0].total,
                    ventasMes: ventasMesVal,
                    cantidadVentasMes: ventasMesResult[0].cantidad_ventas_mes || 0,
                    ventasCompletadas: estadisticasVentas[0].completadas || 0,
                    ventasPendientes: estadisticasVentas[0].pendientes || 0,
                    totalVentasAcumuladas: totalAcumuladoVal,

                    // Tasa de conversión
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
                    SUM(p.Total) as total_ventas
                FROM CLIENTE c
                INNER JOIN PROFORMA p ON c.IdCliente = p.IdCliente
                ${whereClause || 'WHERE 1=1'} AND p.Estado NOT IN ('ANULADA', 'RECHAZADA')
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
    // NUEVO ENDPOINT: Obtener datos de ventas mensuales
    static async ventasPorMes(req, res) {
        try {
            console.log('=== INICIO DIAGNÓSTICO VENTAS ===');

            // Verificar estructura de la tabla VENTA
            try {
                const [tablas] = await conexion.query("SHOW TABLES LIKE 'VENTA'");
                console.log('¿Existe la tabla VENTA?', tablas.length > 0 ? 'SÍ' : 'NO');

                if (tablas.length > 0) {
                    const [columnas] = await conexion.query("DESCRIBE VENTA");
                    console.log('Estructura de la tabla VENTA:', columnas.map(c => `${c.Field} (${c.Type})`));
                }
            } catch (err) {
                console.error('Error al verificar estructura de tabla:', err.message);
            }

            // Verificar triggers
            try {
                const [triggers] = await conexion.query("SHOW TRIGGERS WHERE `Table` = 'FACTURA'");
                console.log('Triggers para tabla FACTURA:', triggers.map(t => t.Trigger));
            } catch (err) {
                console.error('Error al verificar triggers:', err.message);
            }

            // Primero verificamos si hay datos en la tabla VENTA
            const [verificacion] = await conexion.query('SELECT COUNT(*) as total FROM VENTA');
            console.log('Total de registros en VENTA:', verificacion[0].total);

            // Mostrar algunos registros de VENTA (muestra)
            if (verificacion[0].total > 0) {
                const [muestra] = await conexion.query('SELECT * FROM VENTA LIMIT 5');
                console.log('Muestra de registros en VENTA:', JSON.stringify(muestra, null, 2));
            }

            // Verificar facturas existentes
            const [facturas] = await conexion.query('SELECT COUNT(*) as total FROM FACTURA');
            console.log('Total de facturas existentes:', facturas[0].total);

            if (facturas[0].total > 0) {
                const [muestraFacturas] = await conexion.query('SELECT IdFactura, Codigo, FechaEmision, Total, Estado FROM FACTURA LIMIT 5');
                console.log('Muestra de facturas existentes:', JSON.stringify(muestraFacturas, null, 2));
            }

            // Si no hay datos, buscamos facturas para generar datos en VENTA
            if (verificacion[0].total === 0) {
                console.log('No hay registros en la tabla VENTA. Intentando insertar desde facturas existentes...');

                if (facturas[0].total > 0) {
                    console.log('Inicializando la tabla VENTA con datos de facturas existentes...');
                    // Insertar registros en VENTA basados en las facturas existentes
                    const sqlInsert = `
                        INSERT INTO VENTA (IdFactura, FechaVenta, Total, Estado)
                        SELECT 
                            f.IdFactura, 
                            f.FechaEmision, 
                            f.Total, 
                            CASE WHEN f.Estado = 'PAGADA' THEN 'COMPLETADA' ELSE f.Estado END
                        FROM FACTURA f
                        LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura
                        WHERE v.IdVenta IS NULL
                    `;
                    const [resultInsert] = await conexion.query(sqlInsert);
                    console.log('Resultado de inserción en VENTA:', resultInsert);
                    console.log(`Se insertaron ${resultInsert.affectedRows || 0} registros en VENTA`);

                    // Verificar nuevamente después de insertar
                    const [verificacionDespues] = await conexion.query('SELECT COUNT(*) as total FROM VENTA');
                    console.log('Total de registros en VENTA después de inserción:', verificacionDespues[0].total);
                } else {
                    console.log('No hay facturas para migrar a VENTA');
                }
            } else {
                // Verificar si hay facturas que no están en VENTA
                const [faltantes] = await conexion.query(`
                    SELECT COUNT(*) as total FROM FACTURA f 
                    LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura 
                    WHERE v.IdVenta IS NULL
                `);

                console.log('Facturas que no están en VENTA:', faltantes[0].total);

                if (faltantes[0].total > 0) {
                    console.log('Agregando facturas faltantes a VENTA...');
                    const sqlInsertFaltantes = `
                        INSERT INTO VENTA (IdFactura, FechaVenta, Total, Estado)
                        SELECT 
                            f.IdFactura, 
                            f.FechaEmision, 
                            f.Total, 
                            CASE WHEN f.Estado = 'PAGADA' THEN 'COMPLETADA' ELSE f.Estado END
                        FROM FACTURA f
                        LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura
                        WHERE v.IdVenta IS NULL
                    `;
                    const [resultInsertFaltantes] = await conexion.query(sqlInsertFaltantes);
                    console.log(`Se insertaron ${resultInsertFaltantes.affectedRows || 0} registros faltantes en VENTA`);
                }
            }

            const sql = `
                SELECT 
                    DATE_FORMAT(FechaVenta, '%Y-%m') as mes,
                    COUNT(*) as cantidad,
                    SUM(Total) as total_ventas
                FROM VENTA 
                WHERE Estado != 'ANULADA'
                GROUP BY DATE_FORMAT(FechaVenta, '%Y-%m')
                ORDER BY mes ASC
            `;

            console.log('Ejecutando consulta para ventas por mes:', sql);
            const [resultados] = await conexion.query(sql);
            console.log('Resultados ventas por mes:', JSON.stringify(resultados, null, 2));

            // Si no hay resultados, devolvemos un array vacío
            if (resultados.length === 0) {
                console.log('No hay datos de ventas agrupados por mes. Generando datos de ejemplo...');

                // Intentar obtener datos sin agrupar para diagnosticar
                const [todosRegistros] = await conexion.query('SELECT * FROM VENTA LIMIT 20');
                console.log('Registros en VENTA (sin agrupar):', JSON.stringify(todosRegistros, null, 2));

                // Verificar si hay problema con el formato de fechas
                const [verificacionFechas] = await conexion.query("SELECT IdVenta, FechaVenta, DATE_FORMAT(FechaVenta, '%Y-%m') as mes_formateado FROM VENTA LIMIT 10");
                console.log('Verificación de formato de fechas:', JSON.stringify(verificacionFechas, null, 2));

                // Crear algunos datos de ejemplo para mostrar el gráfico
                const datosPrueba = [
                    { mes: '2025-01', cantidad: 0, total_ventas: 0 },
                    { mes: '2025-02', cantidad: 0, total_ventas: 0 },
                    { mes: '2025-03', cantidad: 0, total_ventas: 0 },
                    { mes: '2025-04', cantidad: 0, total_ventas: 0 },
                    { mes: '2025-05', cantidad: 0, total_ventas: 0 },
                    { mes: '2025-06', cantidad: 0, total_ventas: 0 },
                    { mes: '2025-07', cantidad: 0, total_ventas: 0 },
                ];

                console.log('=== FIN DIAGNÓSTICO VENTAS (SIN DATOS) ===');

                res.json({
                    success: true,
                    data: datosPrueba,
                    message: 'No hay datos reales de ventas. Se muestran datos vacíos para el gráfico.'
                });
                return;
            }

            console.log('=== FIN DIAGNÓSTICO VENTAS (CON DATOS) ===');

            res.json({
                success: true,
                data: resultados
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
            console.log('=== INICIO DIAGNÓSTICO TOP CLIENTES VENTAS ===');

            // Verificar datos directamente de VENTA
            const [totalVentas] = await conexion.query('SELECT COUNT(*) as total FROM VENTA');
            console.log('Total registros en tabla VENTA:', totalVentas[0].total);

            // Verificar VENTAS por FACTURA
            const [ventasFactura] = await conexion.query(`
                SELECT COUNT(*) as total
                FROM VENTA v
                INNER JOIN FACTURA f ON v.IdFactura = f.IdFactura
            `);
            console.log('Ventas con relación a facturas:', ventasFactura[0].total);

            // Verificar FACTURAS por CLIENTE
            const [facturasCliente] = await conexion.query(`
                SELECT COUNT(*) as total
                FROM FACTURA f
                INNER JOIN CLIENTE c ON f.IdCliente = c.IdCliente
            `);
            console.log('Facturas con relación a clientes:', facturasCliente[0].total);

            // Primero verificamos si hay datos para este gráfico
            const [verificacion] = await conexion.query(`
                SELECT COUNT(*) as total
                FROM CLIENTE c
                INNER JOIN FACTURA f ON c.IdCliente = f.IdCliente
                INNER JOIN VENTA v ON f.IdFactura = v.IdFactura
            `);

            console.log('Total de registros para top clientes ventas:', verificacion[0].total);

            if (verificacion[0].total === 0) {
                console.log('Diagnóstico de JOIN vacío:');

                // Verificar si hay algún cliente sin facturas
                const [clientesSinFacturas] = await conexion.query(`
                    SELECT COUNT(*) as total 
                    FROM CLIENTE c 
                    LEFT JOIN FACTURA f ON c.IdCliente = f.IdCliente 
                    WHERE f.IdFactura IS NULL
                `);
                console.log('Clientes sin facturas:', clientesSinFacturas[0].total);

                // Verificar si hay facturas sin ventas asociadas
                const [facturasSinVentas] = await conexion.query(`
                    SELECT COUNT(*) as total 
                    FROM FACTURA f 
                    LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura 
                    WHERE v.IdVenta IS NULL
                `);
                console.log('Facturas sin ventas:', facturasSinVentas[0].total);

                // Si hay facturas sin ventas, insertar registros faltantes
                if (facturasSinVentas[0].total > 0) {
                    console.log('Insertando ventas para facturas sin registro...');
                    const sqlInsert = `
                        INSERT INTO VENTA (IdFactura, FechaVenta, Total, Estado)
                        SELECT 
                            f.IdFactura, 
                            f.FechaEmision, 
                            f.Total, 
                            CASE WHEN f.Estado = 'PAGADA' THEN 'COMPLETADA' ELSE f.Estado END
                        FROM FACTURA f
                        LEFT JOIN VENTA v ON f.IdFactura = v.IdFactura
                        WHERE v.IdVenta IS NULL
                    `;
                    const [resultInsert] = await conexion.query(sqlInsert);
                    console.log(`Se insertaron ${resultInsert.affectedRows || 0} registros en VENTA`);

                    // Verificar de nuevo después de insertar
                    const [verificacionDespues] = await conexion.query(`
                        SELECT COUNT(*) as total
                        FROM CLIENTE c
                        INNER JOIN FACTURA f ON c.IdCliente = f.IdCliente
                        INNER JOIN VENTA v ON f.IdFactura = v.IdFactura
                    `);
                    console.log('Total después de inserción:', verificacionDespues[0].total);

                    if (verificacionDespues[0].total > 0) {
                        // Continuar con la consulta después de arreglar
                        const sql = `
                            SELECT 
                                c.RazonSocial,
                                COUNT(v.IdVenta) as total_ventas,
                                SUM(v.Total) as total_monto,
                                ROUND(AVG(v.Total), 2) as promedio_venta
                            FROM CLIENTE c
                            INNER JOIN FACTURA f ON c.IdCliente = f.IdCliente
                            INNER JOIN VENTA v ON f.IdFactura = v.IdFactura
                            WHERE v.Estado != 'ANULADA'
                            GROUP BY c.IdCliente, c.RazonSocial
                            ORDER BY total_monto DESC
                            LIMIT 10
                        `;

                        console.log('Ejecutando consulta para top clientes ventas después de arreglar');
                        const [resultados] = await conexion.query(sql);
                        console.log('Resultados top clientes ventas:', JSON.stringify(resultados, null, 2));
                        console.log('=== FIN DIAGNÓSTICO TOP CLIENTES VENTAS (DATOS ARREGLADOS) ===');

                        res.json({
                            success: true,
                            data: resultados
                        });
                        return;
                    }
                }

                console.log('=== FIN DIAGNÓSTICO TOP CLIENTES VENTAS (SIN DATOS) ===');
                res.json({
                    success: true,
                    data: [],
                    message: 'No hay datos de ventas por cliente'
                });
                return;
            }

            const periodo = req.query.periodo || 'todo';
            let whereClause = '';

            if (periodo === 'mes') {
                whereClause = 'WHERE MONTH(v.FechaVenta) = MONTH(CURDATE()) AND YEAR(v.FechaVenta) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClause = 'WHERE v.FechaVenta >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClause = 'WHERE v.FechaVenta >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClause = 'WHERE YEAR(v.FechaVenta) = YEAR(CURDATE())';
            }

            const sql = `
                SELECT 
                    c.RazonSocial,
                    COUNT(v.IdVenta) as total_ventas,
                    SUM(v.Total) as total_monto,
                    ROUND(AVG(v.Total), 2) as promedio_venta
                FROM CLIENTE c
                INNER JOIN FACTURA f ON c.IdCliente = f.IdCliente
                INNER JOIN VENTA v ON f.IdFactura = v.IdFactura
                ${whereClause || 'WHERE 1=1'} AND v.Estado != 'ANULADA'
                GROUP BY c.IdCliente, c.RazonSocial
                ORDER BY total_monto DESC
                LIMIT 10
            `;

            console.log('Ejecutando consulta para top clientes ventas');
            const [resultados] = await conexion.query(sql);
            console.log('Resultados top clientes ventas:', JSON.stringify(resultados, null, 2));
            console.log('=== FIN DIAGNÓSTICO TOP CLIENTES VENTAS (CON DATOS) ===');

            res.json({
                success: true,
                data: resultados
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
            let whereClauseVenta = '';

            if (periodo === 'mes') {
                whereClauseProforma = 'WHERE MONTH(FechaEmision) = MONTH(CURDATE()) AND YEAR(FechaEmision) = YEAR(CURDATE())';
                whereClauseVenta = 'WHERE MONTH(FechaVenta) = MONTH(CURDATE()) AND YEAR(FechaVenta) = YEAR(CURDATE())';
            } else if (periodo === 'trimestre') {
                whereClauseProforma = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
                whereClauseVenta = 'WHERE FechaVenta >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)';
            } else if (periodo === 'semestre') {
                whereClauseProforma = 'WHERE FechaEmision >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
                whereClauseVenta = 'WHERE FechaVenta >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)';
            } else if (periodo === 'anio') {
                whereClauseProforma = 'WHERE YEAR(FechaEmision) = YEAR(CURDATE())';
                whereClauseVenta = 'WHERE YEAR(FechaVenta) = YEAR(CURDATE())';
            }

            // 1. Obtener proformas aprobadas por mes
            const sqlProformas = `
                SELECT 
                    DATE_FORMAT(FechaEmision, '%Y-%m') as mes,
                    COUNT(*) as cantidad_aprobadas
                FROM PROFORMA
                ${whereClauseProforma || 'WHERE 1=1'} AND Estado IN ('APROBADA', 'CONVERTIDA')
                GROUP BY mes
                ORDER BY mes ASC
            `;

            // 2. Obtener ventas por mes
            const sqlVentas = `
                SELECT 
                    DATE_FORMAT(FechaVenta, '%Y-%m') as mes,
                    COUNT(*) as cantidad_ventas,
                    SUM(COALESCE(Total, 0)) as total_monto
                FROM VENTA
                ${whereClauseVenta || 'WHERE 1=1'} AND Estado != 'ANULADA'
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
