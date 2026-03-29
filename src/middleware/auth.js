// Middleware para verificar si el usuario está autenticado
exports.verificarAutenticacion = (req, res, next) => {
    // Comprueba si el usuario está logueado (si existe una sesión de usuario)
    if (req.session && req.session.usuario) {
        // Si está autenticado, guarda el usuario en req.user para usarlo en las vistas
        req.user = req.session.usuario;
        // Evitar que el navegador cachee páginas protegidas
        res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        return next();
    }
    
    // Si la ruta es del login o recuperación de contraseña, permitir acceso
    if (req.path === '/login' || req.path.startsWith('/recuperar')) {
        return next();
    }
    
    // Si no está autenticado, redirigir al login
    req.flash('error', 'Debe iniciar sesión para acceder a esta página');
    return res.redirect('/login');
};

// Middleware para verificar roles específicos
exports.verificarRol = (...rolesPermitidos) => {
    return (req, res, next) => {
        if (!req.session || !req.session.usuario) {
            req.flash('error', 'Debe iniciar sesión para acceder a esta página');
            return res.redirect('/login');
        }

        const usuario = req.session.usuario;
        const rolUsuario = usuario.IdRol;

        // Verificar si el rol del usuario está en la lista de roles permitidos
        if (rolesPermitidos.includes(rolUsuario)) {
            return next();
        }

        // Si no tiene permiso, redirigir según el rol
        req.flash('error', 'No tiene permisos para acceder a esta página');
        
        // Si es empleado (IdRol 2), redirigir a marcado de asistencia
        if (rolUsuario === 2) {
            return res.redirect('/asistencia/marcar');
        }
        
        // Para otros roles, redirigir al menú principal
        return res.redirect('/menu/principal');
    };
};

// Función auxiliar para verificar permisos en las vistas
exports.tienePermiso = (usuario, modulo) => {
    if (!usuario || !usuario.IdRol) {
        return false;
    }

    const permisos = {
        // ─── Administrador (IdRol = 1) ─────────────────────────────
        // Acceso total al sistema (AI-009: Configuración del Sistema)
        1: {
            proformas:   true,  // AI-003
            facturas:    true,  // AI-004
            clientes:    true,  // AI-001
            productos:   true,  // AI-002
            empleados:   true,  // AI-005
            pagos:       true,  // AI-007
            reportes:    true,  // AI-008
            usuarios:    true,  // AI-009
            asistencias: true,  // AI-006
            empresa:     true,  // AI-009
            auditoria:   true   // AI-010
        },
        // ─── Empleado (IdRol = 2) ──────────────────────────────────
        // Solo puede registrar su asistencia (AI-006)
        2: {
            proformas:   false,
            facturas:    false,
            clientes:    false,
            productos:   false,
            empleados:   false,
            pagos:       false,
            reportes:    false,
            usuarios:    false,
            asistencias: false, // accede vía /asistencia/marcar, no vía gestión
            empresa:     false,
            auditoria:   false
        },
        // ─── Supervisor (IdRol = 3) ────────────────────────────────
        // Acceso operativo: puede ver/crear en módulos clave
        // Sin acceso a: Usuarios, Empresa, Auditoría (AI-009/AI-010)
        3: {
            proformas:   true,  // AI-003
            facturas:    true,  // AI-004
            clientes:    true,  // AI-001
            productos:   true,  // AI-002
            empleados:   true,  // AI-005
            pagos:       true,  // AI-007
            reportes:    true,  // AI-008
            usuarios:    false, // sin acceso (configuración de sistema)
            asistencias: true,  // AI-006
            empresa:     false, // sin acceso (configuración de sistema)
            auditoria:   false  // sin acceso (registro de seguridad)
        },
        // ─── Vendedor (IdRol = 4) ──────────────────────────────────
        // Responsable de Proformas y Cotizaciones (AI-003)
        // Necesita leer Clientes (AI-001) y Productos (AI-002) para cotizar
        4: {
            proformas:   true,  // AI-003 — responsable principal
            facturas:    false,
            clientes:    true,  // AI-001 — lectura para cotizaciones
            productos:   true,  // AI-002 — lectura para cotizaciones
            empleados:   false,
            pagos:       false,
            reportes:    false,
            usuarios:    false,
            asistencias: false,
            empresa:     false,
            auditoria:   false
        }
    };

    return permisos[usuario.IdRol]?.[modulo] || false;
};

