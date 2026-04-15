const Cliente = require('../modelos/Cliente');
const Empleado = require('../modelos/Empleado');
const Proforma = require('../modelos/Proforma');
const Producto = require('../modelos/Producto');
const Auditoria = require('../modelos/Auditoria');
const pool = require('../bd/conexion');

exports.mostrarMenu = async (req, res) => {
    try {
        const periodo = req.query.periodo || 'todo';
        const buildFilterWhere = (dateColumnOrExpr) => {
            if (!dateColumnOrExpr) return '';

            if (periodo === 'mes') {
                return `AND MONTH(${dateColumnOrExpr}) = MONTH(CURDATE()) AND YEAR(${dateColumnOrExpr}) = YEAR(CURDATE())`;
            }
            if (periodo === 'trimestre') {
                return `AND ${dateColumnOrExpr} >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)`;
            }
            if (periodo === 'semestre') {
                return `AND ${dateColumnOrExpr} >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)`;
            }
            if (periodo === 'anio') {
                return `AND YEAR(${dateColumnOrExpr}) = YEAR(CURDATE())`;
            }

            return '';
        };

        // Mantener filtros actuales para tablas con FechaRegistro local.
        const filterWhere = buildFilterWhere('FechaRegistro');

        // Compatibilidad con Railway: detectar columnas de fecha disponibles en PROFORMA.
        let fechaFiltroProforma = null;
        let fechaActividadExpr = 'NULL';
        try {
            const [proformaColumns] = await pool.query('SHOW COLUMNS FROM PROFORMA');
            const columnSet = new Set((proformaColumns || []).map(col => String(col.Field || '').toLowerCase()));
            const hasFechaEmision = columnSet.has('fechaemision');
            const hasFechaRegistro = columnSet.has('fecharegistro');

            // Railway suele tener FechaEmision consistente como fecha de negocio.
            if (hasFechaEmision && hasFechaRegistro) {
                fechaFiltroProforma = 'FechaEmision';
                fechaActividadExpr = `COALESCE(NULLIF(DATE(FechaEmision), '0000-00-00'), NULLIF(DATE(FechaRegistro), '0000-00-00'))`;
            } else if (hasFechaEmision) {
                fechaFiltroProforma = 'FechaEmision';
                fechaActividadExpr = `NULLIF(DATE(FechaEmision), '0000-00-00')`;
            } else if (hasFechaRegistro) {
                fechaFiltroProforma = 'FechaRegistro';
                fechaActividadExpr = `NULLIF(DATE(FechaRegistro), '0000-00-00')`;
            }
        } catch (err) {
            console.error('Error al detectar columnas de PROFORMA:', err.message);
        }

        const filterWhereProforma = buildFilterWhere(fechaFiltroProforma);
        const filterWhereProformaAlias = buildFilterWhere(fechaFiltroProforma ? `p.${fechaFiltroProforma}` : null);
        const orderByFechaProforma = fechaFiltroProforma ? `p.${fechaFiltroProforma}` : 'p.IdProforma';

        // Objeto para almacenar estadisticas
        let estadisticas = {
            clientes: 0,
            empleados: 0,
            proformas: 0,
            productos: 0
        };

        // Contadores basicos
        try {
            const [c] = await pool.query(`SELECT COUNT(*) as t FROM CLIENTE WHERE Estado = 1 ${filterWhere}`);
            estadisticas.clientes = c[0].t;
        } catch (err) { console.error('Error al contar clientes:', err); }

        try {
            const [e] = await pool.query(`SELECT COUNT(*) as t FROM EMPLEADO WHERE Estado = 'ACTIVO'`);
            estadisticas.empleados = e[0].t;
        } catch (err) { console.error('Error al contar empleados:', err); }

        try {
            const [p] = await pool.query(`SELECT COUNT(*) as t FROM PROFORMA WHERE 1=1 ${filterWhereProforma}`);
            estadisticas.proformas = p[0].t;
        } catch (err) { console.error('Error al contar proformas:', err); }

        try {
            const [pr] = await pool.query(`SELECT COUNT(*) as t FROM PRODUCTO WHERE Estado = 1 ${filterWhere}`);
            estadisticas.productos = pr[0].t;
        } catch (err) { console.error('Error al contar productos:', err); }

        // Actividad de proformas creadas: semana actual (con fallback a ultima semana con datos)
        let actividadSemanal = [0, 0, 0, 0, 0, 0, 0];
        let actividadSemanalLabels = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'];
        try {
            const [rows] = await pool.query(`
                SELECT DATE_FORMAT(${fechaActividadExpr}, '%Y-%m-%d') AS fecha,
                       COUNT(*) AS total
                FROM PROFORMA
                WHERE ${fechaActividadExpr} IS NOT NULL
                GROUP BY DATE_FORMAT(${fechaActividadExpr}, '%Y-%m-%d')
                ORDER BY fecha ASC
            `);

            const dayNames = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
            const formatDate = (date) => {
                const y = date.getFullYear();
                const m = String(date.getMonth() + 1).padStart(2, '0');
                const d = String(date.getDate()).padStart(2, '0');
                return `${y}-${m}-${d}`;
            };
            const normalizeDateKey = (value) => {
                if (!value) return null;

                if (value instanceof Date && !Number.isNaN(value.getTime())) {
                    return formatDate(value);
                }

                const raw = String(value).trim();
                const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
                if (m && m[1]) return m[1];

                const parsed = new Date(raw);
                if (!Number.isNaN(parsed.getTime())) {
                    return formatDate(parsed);
                }

                return null;
            };

            const conteoPorFecha = {};
            let ultimaFechaConDatos = null;
            rows.forEach(r => {
                const key = normalizeDateKey(r.fecha);
                if (!key) return;

                conteoPorFecha[key] = Number(r.total) || 0;
                if (!ultimaFechaConDatos || key > ultimaFechaConDatos) {
                    ultimaFechaConDatos = key;
                }
            });

            const getWeekDates = (anchorDate) => {
                const a = new Date(anchorDate);
                a.setHours(0, 0, 0, 0);

                // Semana ISO: lunes (0) a domingo (6)
                const offsetToMonday = (a.getDay() + 6) % 7;
                const monday = new Date(a);
                monday.setDate(a.getDate() - offsetToMonday);

                const dates = [];
                for (let i = 0; i < 7; i++) {
                    const d = new Date(monday);
                    d.setDate(monday.getDate() + i);
                    dates.push(d);
                }
                return dates;
            };

            let weekDates = getWeekDates(new Date());
            const totalSemanaActual = weekDates.reduce((acc, d) => acc + (conteoPorFecha[formatDate(d)] || 0), 0);

            // Si la semana actual no tiene actividad, mostrar la última semana con datos.
            if (totalSemanaActual === 0 && ultimaFechaConDatos) {
                const ultima = new Date(`${ultimaFechaConDatos}T00:00:00`);
                if (!Number.isNaN(ultima.getTime())) {
                    weekDates = getWeekDates(ultima);
                }
            }

            actividadSemanal = weekDates.map(d => conteoPorFecha[formatDate(d)] || 0);
            actividadSemanalLabels = weekDates.map(d => dayNames[d.getDay()]);
        } catch (err) {
            console.error('Error al obtener actividad semanal:', err);
        }

        // Actividad de proformas creadas por mes (ultimos 6 meses, incluyendo meses sin datos)
        let actividadMensual = { labels: [], datos: [] };
        try {
            const [rows] = await pool.query(`
                SELECT 
                    DATE_FORMAT(${fechaActividadExpr}, '%Y-%m') as mes,
                    COUNT(*) as total
                FROM PROFORMA
                WHERE ${fechaActividadExpr} >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 5 MONTH)
                GROUP BY DATE_FORMAT(${fechaActividadExpr}, '%Y-%m')
                ORDER BY mes ASC
            `);

            const conteoPorMes = {};
            rows.forEach(r => {
                if (r.mes) {
                    conteoPorMes[String(r.mes)] = Number(r.total) || 0;
                }
            });

            const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
            const baseMonth = new Date();
            baseMonth.setDate(1);
            baseMonth.setHours(0, 0, 0, 0);

            actividadMensual.labels = [];
            actividadMensual.datos = [];

            for (let i = 5; i >= 0; i--) {
                const d = new Date(baseMonth.getFullYear(), baseMonth.getMonth() - i, 1);
                const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                actividadMensual.labels.push(monthNames[d.getMonth()]);
                actividadMensual.datos.push(conteoPorMes[key] || 0);
            }
        } catch (err) {
            console.error('Error al obtener actividad mensual:', err);
        }

        // Proformas recientes (ultimas 10) para la tabla
        let proformasRecientes = [];
        try {
            const [rows] = await pool.query(`
                SELECT p.IdProforma, p.Codigo, p.FechaEmision, p.Total, p.Estado,
                       COALESCE(c.RazonSocial, 'Sin cliente') as ClienteNombre
                FROM PROFORMA p
                LEFT JOIN CLIENTE c ON p.IdCliente = c.IdCliente
                  WHERE 1=1 ${filterWhereProformaAlias}
                  ORDER BY ${orderByFechaProforma} DESC
                LIMIT 5
            `);
            proformasRecientes = rows;
        } catch (err) {
            console.error('Error al obtener proformas recientes:', err);
        }

        // Contadores por estado de proformas
        let estadosProformas = { pendientes: 0, aprobadas: 0, vendidas: 0, vencidas: 0, rechazadas: 0 };
        try {
            const [rows] = await pool.query(`
                SELECT Estado, COUNT(*) as total
                FROM PROFORMA
                WHERE 1=1 ${filterWhereProforma}
                GROUP BY Estado
            `);
            rows.forEach(r => {
                const estado = r.Estado.toLowerCase();
                if (estado === 'pendiente') estadosProformas.pendientes = r.total;
                else if (estado === 'aprobada') estadosProformas.aprobadas = r.total;
                else if (estado === 'vendida') estadosProformas.vendidas = r.total;
                else if (estado === 'vencida') estadosProformas.vencidas = r.total;
                else if (estado === 'rechazada') estadosProformas.rechazadas = r.total;
            });
        } catch (err) {
            console.error('Error al obtener estados de proformas:', err);
        }

        // Auditoria reciente para dashboard
        let auditoriaReciente = [];
        try {
            const auditoria = await Auditoria.listarRecientes(2);
            auditoriaReciente = auditoria && Array.isArray(auditoria) ? auditoria : [];
            console.log(`✓ Auditoria cargada: ${auditoriaReciente.length} registros`);
        } catch (err) {
            console.error('✗ Error al obtener auditoria reciente:', err.message);
            auditoriaReciente = [];
        }

        // Productos con stock bajo (stock <= stockMinimo)
        let productosStockBajo = [];
        try {
            productosStockBajo = await Producto.listarStockBajo();
        } catch (err) {
            console.error('Error al obtener stock bajo:', err.message);
        }

        // Pasar datos a la vista
        res.render('menu/principal', {
            estadisticas,
            actividadSemanal: JSON.stringify(actividadSemanal),
            actividadSemanalLabels: JSON.stringify(actividadSemanalLabels),
            actividadMensual: JSON.stringify(actividadMensual),
            proformasRecientes,
            estadosProformas: JSON.stringify(estadosProformas),
            auditoriaReciente,
            productosStockBajo,
            periodo
        });
    } catch (error) {
        console.error('Error general al obtener estadisticas:', error);
        res.render('menu/principal', {
            estadisticas: { clientes: 0, empleados: 0, proformas: 0, productos: 0 },
            actividadSemanal: JSON.stringify([0, 0, 0, 0, 0, 0, 0]),
            actividadSemanalLabels: JSON.stringify(['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom']),
            actividadMensual: JSON.stringify({ labels: [], datos: [] }),
            proformasRecientes: [],
            estadosProformas: JSON.stringify({ pendientes: 0, aprobadas: 0, vendidas: 0, vencidas: 0 }),
            auditoriaReciente: [],
            productosStockBajo: [],
            periodo: 'todo'
        });
    }
};