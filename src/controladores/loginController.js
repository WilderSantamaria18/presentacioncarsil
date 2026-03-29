const Usuario = require('../modelos/Usuario');
const { log } = require('../middleware/auditoria');

exports.mostrarLogin = (req, res) => {
    // Si ya tiene sesión activa, redirigir al menú
    if (req.session && req.session.usuario) {
        return res.redirect('/menu/principal');
    }
    res.render('login/login', { error: null });
};

exports.procesarLogin = async (req, res) => {
    const { correo, clave } = req.body;
    try {
        const usuario = await Usuario.autenticar(correo, clave);
        if (usuario) {
            req.session.regenerate((err) => {
                if (err) {
                    console.error('Error al regenerar sesion:', err);
                    return res.render('login/login', { error: 'Error interno del servidor.' });
                }
                
                usuario.LoginTime = Date.now();
                req.session.usuario = usuario;
                
                req.session.save(async (err) => {
                    if (err) {
                        console.error('Error al guardar sesion:', err);
                        return res.render('login/login', { error: 'Error interno del servidor.' });
                    }
                    
                    // Registrar log DESPUES de que la sesion esta establecida para que no salga 'Anonimo'
                    await log(req, 'AUTH', 'LOGIN', `Inicio de sesion exitoso: ${correo}`);

                    if (usuario.IdRol === 2) {
                        return res.redirect('/asistencia/marcar');
                    } else {
                        return res.redirect('/menu');
                    }
                });
            });
        } else {
            await log(req, 'AUTH', 'LOGIN_FALLIDO', `Intento de acceso fallido: ${correo}`);
            res.render('login/login', { error: 'Correo o contrasena incorrectos.' });
        }
    } catch (error) {
        console.error('Error en el login:', error);
        res.render('login/login', { error: 'Error interno del servidor.' });
    }
};

exports.cerrarSesion = async (req, res) => {
    await log(req, 'AUTH', 'LOGOUT', `Cierre de sesion: ${req.session.usuario ? req.session.usuario.Correo : 'desconocido'}`);
    req.session.destroy((err) => {
        if (err) {
            console.error('Error al cerrar sesion:', err);
        }
        res.clearCookie('connect.sid');
        res.redirect('/login');
    });
};