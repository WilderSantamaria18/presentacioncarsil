// Middleware para soportar PUT y DELETE desde formularios HTML usando _method
// Lee el campo _method tanto del body del formulario como de la query string
const methodOverride = require('method-override');

function methodOverrideMiddleware(req, res, next) {
    // 1. Intentar leer del body (formularios normales)
    if (req.body && req.body._method) {
        req.method = req.body._method.toUpperCase();
        delete req.body._method;
    }
    // 2. Fallback: leer de la query string (?_method=PUT)
    else if (req.query && req.query._method) {
        req.method = req.query._method.toUpperCase();
        delete req.query._method;
    }
    next();
}

module.exports = methodOverrideMiddleware;
