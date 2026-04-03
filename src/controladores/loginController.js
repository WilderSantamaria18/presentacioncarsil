const Usuario = require('../modelos/Usuario');
const { log } = require('../middleware/auditoria');

exports.mostrarLogin = (req, res) => {
    // Si ya tiene sesión activa, redirigir al menú
    if (req.session && req.session.usuario) {
        return res.redirect('/menu/principal');
    }
    const rememberEmail = req.cookies.rememberEmail || '';
    res.render('login/login', { error: null, rememberEmail });
};

exports.procesarLogin = async (req, res) => {
    const { correo, clave, rememberMe } = req.body;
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

                    // Manejar cookie de "Recordarme"
                    if (rememberMe) {
                        res.cookie('rememberEmail', correo, { 
                            maxAge: 30 * 24 * 60 * 60 * 1000, 
                            httpOnly: true,
                            secure: process.env.NODE_ENV === 'production'
                        });
                    } else {
                        res.clearCookie('rememberEmail');
                    }

                    if (usuario.IdRol === 2) {
                        return res.redirect('/asistencia/marcar');
                    } else {
                        return res.redirect('/menu');
                    }
                });
            });
        } else {
            const rememberEmail = req.cookies.rememberEmail || '';
            await log(req, 'AUTH', 'LOGIN_FALLIDO', `Intento de acceso fallido: ${correo}`);
            res.render('login/login', { error: 'Correo o contrasena incorrectos.', rememberEmail });
        }
    } catch (error) {
        console.error('Error en el login:', error);
        const rememberEmail = req.cookies.rememberEmail || '';
        res.render('login/login', { error: 'Error interno del servidor.', rememberEmail });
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