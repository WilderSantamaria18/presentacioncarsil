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
            // Resetear intentos fallidos al iniciar sesión con éxito
            await Usuario.resetearIntentos(usuario.IdUsuario).catch(e => console.error('Error al resetear intentos:', e));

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
                    
                    // Registrar log DESPUÉS de que la sesion esta establecida para que no salga 'Anonimo'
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
            // Si el correo existe pero la clave es incorrecta, incrementar intentos
            await Usuario.incrementarIntentos(correo).catch(e => console.error('Error al incrementar intentos:', e));
            
            // Verificar si el usuario se acaba de bloquear
            const bloqueado = await Usuario.verificarBloqueo(correo);
            const msgError = bloqueado 
                ? 'Ha excedido el número de intentos permitidos (3). Por favor, espere 10 minutos para intentar nuevamente.' 
                : 'Correo o contraseña incorrectos.';

            const rememberEmail = req.cookies.rememberEmail || '';
            await log(req, 'AUTH', 'LOGIN_FALLIDO', `Intento de acceso fallido: ${correo}`);
            res.render('login/login', { error: msgError, rememberEmail });
        }
    } catch (error) {
        if (error.message === 'BLOQUEO_TEMPORAL') {
            const rememberEmail = req.cookies.rememberEmail || '';
            return res.render('login/login', { 
                error: 'Ha excedido el número de intentos permitidos (3). Por favor, espere 10 minutos para intentar nuevamente.', 
                rememberEmail 
            });
        }

        if (error.message === 'CUENTA_INACTIVA') {
            const rememberEmail = req.cookies.rememberEmail || '';
            return res.render('login/login', { error: 'Esta cuenta está desactivada. Por favor, contacte al administrador.', rememberEmail });
        }
        
        if (error.message === 'DATABASE_UPDATE_REQUIRED') {
            const rememberEmail = req.cookies.rememberEmail || '';
            return res.render('login/login', { 
                error: '⚠️ El sistema requiere una actualización de seguridad en la base de datos para habilitar el control de intentos. Por favor, ejecute el script SQL proporcionado o contacte al administrador.', 
                rememberEmail 
            });
        }
        
        console.error('Error crítico en el login:', error);
        const rememberEmail = req.cookies.rememberEmail || '';
        res.render('login/login', { error: 'Error interno del servidor. Por favor, intente más tarde o verifique su conexión.', rememberEmail });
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