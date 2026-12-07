import jwt from 'jsonwebtoken'
import { conmysql } from '../bd.js'

const JWT_SECRET = process.env.JWT_SECRET
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h'

export const login = async (req, res) => {
    try {
        const { usr_usuario, usr_clave } = req.body

        if (!usr_usuario || !usr_clave) {
            return res.status(400).json({
                message: 'Debe enviar usr_usuario y usr_clave'
            })
        }

        if (!JWT_SECRET) {
            console.error('Falta configurar JWT_SECRET en las variables de entorno')
            return res.status(500).json({ message: 'Error de configuración del servidor' })
        }

        const [usuarios] = await conmysql.query(
            `SELECT
                u.usr_id,
                u.rol_id,
                r.rol_nombre,
                u.usr_usuario,
                u.usr_clave,
                u.usr_nombre,
                u.usr_correo
             FROM usuarios u
             INNER JOIN roles r ON u.rol_id = r.rol_id
             WHERE u.usr_usuario = ? AND u.usr_activo = 1`,
            [usr_usuario]
        )

        if (usuarios.length === 0) {
            return res.status(401).json({
                message: 'Usuario no encontrado o inactivo'
            })
        }

        const usuario = usuarios[0]

        // Nota: si guardas contraseñas hasheadas con bcrypt, reemplaza esta validación por bcrypt.compare(usr_clave, usuario.usr_clave)
        if (usuario.usr_clave !== usr_clave) {
            return res.status(401).json({
                message: 'Contraseña incorrecta'
            })
        }

        const [menus] = await conmysql.query(
            `SELECT
                m.men_icono AS icono,
                m.men_nombre AS descripcion,
                m.men_url AS url,
                m.men_id,
                m.men_padre,
                m.men_orden,
                rm.rme_ver,
                rm.rme_crear,
                rm.rme_editar,
                rm.rme_eliminar
             FROM roles_menus rm
             INNER JOIN roles r ON rm.rol_id = r.rol_id
             INNER JOIN menus m ON rm.men_id = m.men_id
             WHERE rm.rol_id = ?
               AND rm.rme_ver = 1
               AND m.men_activo = 1
             ORDER BY m.men_orden, m.men_id`,
            [usuario.rol_id]
        )

        const token = jwt.sign(
            {
                usr_id: usuario.usr_id,
                rol_id: usuario.rol_id,
                rol_nombre: usuario.rol_nombre,
                usr_usuario: usuario.usr_usuario
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        )

        return res.json({
            message: 'Inicio de sesión exitoso',
            token,
            usuario: {
                usr_id: usuario.usr_id,
                rol_id: usuario.rol_id,
                rol_nombre: usuario.rol_nombre,
                usr_usuario: usuario.usr_usuario,
                usr_nombre: usuario.usr_nombre,
                usr_correo: usuario.usr_correo
            },
            menus
        })
    } catch (error) {
        console.error(error)
        return res.status(500).json({ message: 'Error en el servidor' })
    }
}

// Exporta loginUsuario si login.routes.js lo importa; ajusta si tiene lógica propia
export const loginUsuario = login