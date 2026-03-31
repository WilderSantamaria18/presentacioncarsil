const Notificacion = require('../modelos/Notificacion');

// Iconos por modulo
const moduloIconos = {
    clientes: 'bi-people',
    proformas: 'bi-file-earmark-text',
    facturas: 'bi-receipt',
    productos: 'bi-box-seam',
    empleados: 'bi-person-badge',
    pagos: 'bi-wallet2',
    asistencias: 'bi-calendar-check',
    usuarios: 'bi-shield-check',
    roles: 'bi-key',
    empresa: 'bi-gear'
};

// Nombres legibles por modulo
const moduloNombres = {
    clientes: 'Cliente',
    proformas: 'Proforma',
    facturas: 'Factura',
    productos: 'Producto',
    empleados: 'Empleado',
    pagos: 'Pago',
    asistencias: 'Asistencia',
    usuarios: 'Usuario',
    roles: 'Rol',
    empresa: 'Empresa'
};

/**
 * Registra una notificacion de forma asincrona (no bloquea la respuesta)
 */
function registrarNotificacion(tipo, modulo, detalle, usuario) {
    const nombreModulo = moduloNombres[modulo] || modulo;
    let mensaje = '';

    switch (tipo) {
        case 'CREAR':
            mensaje = `Se registro un nuevo ${nombreModulo}`;
            break;
        case 'ACTUALIZAR':
            mensaje = `Se actualizo un ${nombreModulo}`;
            break;
        case 'ELIMINAR':
            mensaje = `Se elimino un ${nombreModulo}`;
            break;
        default:
            mensaje = `Operacion en ${nombreModulo}`;
    }

    // Fire and forget - no bloquea la respuesta
    Notificacion.crear({
        Tipo: tipo,
        Modulo: modulo,
        Mensaje: mensaje,
        Detalle: detalle || null,
        Usuario: usuario || null
    }).catch(err => {
        console.error('Error al crear notificacion:', err.message);
    });
}

/**
 * Middleware que intercepta las respuestas de redirect despues de un CRUD
 */
function notificacionMiddleware(modulo) {
    const moduloPathMap = {
        'asistencias': '/asistencia',
        'empleados': '/empleados',
        'clientes': '/clientes',
        'usuarios': '/usuarios',
        'empresa': '/empresa',
        'proformas': '/proformas',
        'facturas': '/facturas',
        'productos': '/productos',
        'roles': '/roles',
        'pagos': '/pagos'
    };

    return function (req, res, next) {
        // Filtrar por ruta para evitar duplicados si el middleware está montado en '/'
        const targetPath = moduloPathMap[modulo];
        if (targetPath && !req.originalUrl.startsWith(targetPath)) {
            return next();
        }

        // Evitar doble envoltorio si se aplican múltiples middlewares de notificación
        if (res._notificacionWrapped) {
            return next();
        }
        res._notificacionWrapped = true;

        // Guardar el redirect original
        const originalRedirect = res.redirect.bind(res);
        const u = req.session && req.session.usuario ? req.session.usuario : null;
        const usuarioNombreComp = u ? `${u.Nombres} ${u.Apellidos || ''}`.trim() : 'Sistema';

        res.redirect = function (url) {
            // Evitar duplicados en la misma solicitud (si el middleware se ejecuta varias veces)
            if (req._notificacionProcesada) {
                return originalRedirect(url);
            }
            req._notificacionProcesada = true;

            try {
                // Detectar tipo de operacion por el metodo HTTP y la URL
                let tipo = null;
                let detalle = null;

                // Intentamos extraer un nombre descriptivo del body (con máx. seguridad)
                const b = req?.body;
                const nombreDescriptivo = b?.RazonSocial || b?.Nombres || b?.Nombre || b?.Descripcion || b?.Codigo || null;

                // Detectar si la URL indica eliminación/inactivación
                const isDeleteUrl = typeof url === 'string' && (
                    url.toLowerCase().includes('delete') || 
                    url.toLowerCase().includes('eliminar') || 
                    url.toLowerCase().includes('inactivar')
                );

                if ((req.method === 'DELETE' || isDeleteUrl) && req.params.id) {
                    tipo = 'ELIMINAR';
                    detalle = nombreDescriptivo || `ID: ${req.params.id}`;
                } else if (req.method === 'POST' && !req.params.id) {
                    tipo = 'CREAR';
                    detalle = nombreDescriptivo;
                } else if (req.method === 'POST' && req.params.id) {
                    tipo = 'ACTUALIZAR';
                    detalle = nombreDescriptivo || `ID: ${req.params.id}`;
                } else if (req.method === 'PUT' || req.method === 'PATCH') {
                    tipo = 'ACTUALIZAR';
                    detalle = nombreDescriptivo || `ID: ${req.params.id}`;
                }

                // Solo registrar si es una operacion CRUD válida y no un simple listado
                if (tipo && typeof url === 'string' && !url.includes('error=')) {
                    registrarNotificacion(tipo, modulo, detalle, usuarioNombreComp);
                }
            } catch (err) {
                console.error('CRITICAL ERROR in Notification Middleware:', err);
            }

            // Llamar al redirect original (SIEMPRE se llama, el crash no debería impedir esto si usamos try/catch)
            return originalRedirect(url);
        };

        next();
    };
}

module.exports = { notificacionMiddleware, registrarNotificacion, moduloIconos };
