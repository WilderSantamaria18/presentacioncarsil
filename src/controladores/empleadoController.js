const Empleado = require('../modelos/Empleado');
const Usuario = require('../modelos/Usuario');
const { log } = require('../middleware/auditoria');

exports.list = async (req, res) => {
    try {
        const [empleados, usuarios] = await Promise.all([
            Empleado.getAll(),
            Usuario.getAll()
        ]);
        const user = req.session && req.session.usuario ? req.session.usuario : null;

        res.render('empleados/lista', {
            empleados,
            usuarios,
            user: user,
            success: req.flash('success'),
            error: req.flash('error')
        });
    } catch (error) {
        console.error('Error al listar empleados:', error);
        req.flash('error', 'Error al cargar empleados');
        res.redirect('/menu/principal');
    }
};

exports.createForm = async (req, res) => {
    try {
        const usuarios = await Usuario.getAll();
        const user = req.session && req.session.usuario ? req.session.usuario : null;

        res.render('empleados/create', {
            usuarios,
            user: user,
            messages: {
                success: req.flash('success'),
                error: req.flash('error')
            }
        });
    } catch (error) {
        console.error('Error al cargar formulario:', error);
        req.flash('error', 'Error al cargar formulario');
        res.redirect('/empleados');
    }
};

exports.create = async (req, res) => {
    try {
        await Empleado.create(req.body);
        await log(req, 'EMPLEADOS', 'CREAR', `Creo el empleado: ${req.body.Nombres || ''} ${req.body.Apellidos || ''} (Doc: ${req.body.NumeroDocumento || ''})`);
        req.flash('success', 'Empleado creado exitosamente');
        res.redirect('/empleados');
    } catch (error) {
        console.error('Error al crear empleado:', error);
        req.flash('error', 'Error al crear empleado');
        res.redirect('/empleados/nuevo');
    }
};

exports.editForm = async (req, res) => {
    try {
        const empleado = await Empleado.getById(req.params.id);
        const usuarios = await Usuario.getAll();
        const user = req.session && req.session.usuario ? req.session.usuario : null;

        if (!empleado) {
            req.flash('error', 'Empleado no encontrado');
            return res.redirect('/empleados');
        }

        res.render('empleados/edit', {
            empleado,
            usuarios,
            user: user,
            messages: {
                success: req.flash('success'),
                error: req.flash('error')
            }
        });
    } catch (error) {
        console.error('Error al cargar empleado:', error);
        req.flash('error', 'Error al cargar empleado');
        res.redirect('/empleados');
    }
};

exports.update = async (req, res) => {
    try {
        await Empleado.update(req.params.id, req.body);
        await log(req, 'EMPLEADOS', 'ACTUALIZAR', `Actualizo el empleado ID ${req.params.id}: ${req.body.Nombres || ''} ${req.body.Apellidos || ''}`);
        req.flash('success', 'Empleado actualizado exitosamente');
        res.redirect('/empleados');
    } catch (error) {
        console.error('Error al actualizar empleado:', error);
        req.flash('error', 'Error al actualizar empleado');
        res.redirect(`/empleados/editar/${req.params.id}`);
    }
};

exports.delete = async (req, res) => {
    try {
        await Empleado.delete(req.params.id);
        await log(req, 'EMPLEADOS', 'ELIMINAR', `Inactivo el empleado ID ${req.params.id}`);
        req.flash('success', 'Empleado inactivado exitosamente');
        res.redirect('/empleados');
    } catch (error) {
        console.error('Error al inactivar empleado:', error);
        req.flash('error', 'Error al inactivar empleado');
        res.redirect('/empleados');
    }
};

exports.activar = async (req, res) => {
    try {
        await Empleado.activar(req.params.id);
        await log(req, 'EMPLEADOS', 'ACTIVAR', `Reactivo el empleado ID ${req.params.id}`);
        req.flash('success', 'Empleado reactivado exitosamente');
        res.redirect('/empleados');
    } catch (error) {
        console.error('Error al reactivar empleado:', error);
        req.flash('error', 'Error al reactivar empleado');
        res.redirect('/empleados');
    }
};