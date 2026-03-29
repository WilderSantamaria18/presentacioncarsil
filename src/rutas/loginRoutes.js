const express = require('express');
const router = express.Router();
const loginController = require('../controladores/loginController');

router.get('/', (req, res) => res.redirect('/login'));

router.get('/login', loginController.mostrarLogin);
router.post('/login', loginController.procesarLogin);
router.get('/logout', loginController.cerrarSesion);

// API: info de sesión activa (para el modal de expiración)
// GET /api/session-info  → solo lectura, NO toca la sesión (para no resetear el timer)
router.get('/api/session-info', (req, res) => {
    if (!req.session || !req.session.usuario) {
        return res.json({ authenticated: false, expiresAt: null, remainingMs: 0 });
    }
    // NO llamar req.session.touch() aquí; eso resetearía el timer en cada ping
    const expiresAt = req.session.cookie.expires
        ? new Date(req.session.cookie.expires).getTime()
        : Date.now() + (req.session.cookie.maxAge || 5 * 60 * 1000);
    const remainingMs = Math.max(0, expiresAt - Date.now());
    return res.json({ authenticated: true, expiresAt, remainingMs });
});

// API: renovar sesión explícitamente (solo cuando el usuario hace clic en "Renovar")
router.post('/api/session-renew', (req, res) => {
    if (!req.session || !req.session.usuario) {
        return res.json({ authenticated: false });
    }
    req.session.touch(); // resetear el timer
    req.session.save((err) => {
        if (err) {
            console.error('Error al guardar sesión:', err);
            return res.status(500).json({ authenticated: true, error: 'Error al renovar' });
        }
        const expiresAt = req.session.cookie.expires
            ? new Date(req.session.cookie.expires).getTime()
            : Date.now() + (req.session.cookie.maxAge || 1.5 * 60 * 1000);
        const remainingMs = Math.max(0, expiresAt - Date.now());
        return res.json({ authenticated: true, expiresAt, remainingMs });
    });
});

module.exports = router;