import { conmysql } from '../bd.js'

// LISTAR TODOS LOS CLIENTES
export const getClientes = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'SELECT * FROM clientes'
        )

        res.json({
            total: result.length,
            data: result
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error en el servidor' })
    }
}

// BUSCAR CLIENTE POR ID
export const getClientesXID = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'SELECT * FROM clientes WHERE cli_id = ?',
            [req.params.id]
        )

        if (result.length === 0) {
            return res.status(404).json({
                message: 'Cliente no encontrado'
            })
        }

        res.json({
            total: result.length,
            data: result[0]
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error en el servidor' })
    }
}

// INSERTAR CLIENTE - POST
export const postClientes = async (req, res) => {
    try {
        const {
            cli_identificacion,
            cli_nombre,
            cli_telefono,
            cli_correo,
            cli_direccion,
            cli_pais,
            cli_ciudad
        } = req.body

        if (!cli_identificacion || !cli_nombre) {
            return res.status(400).json({
                message: 'La identificación y el nombre son obligatorios'
            })
        }

        const [result] = await conmysql.query(
            `INSERT INTO clientes
            (cli_identificacion, cli_nombre, cli_telefono,
            cli_correo, cli_direccion, cli_pais, cli_ciudad)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                cli_identificacion,
                cli_nombre,
                cli_telefono ?? null,
                cli_correo ?? null,
                cli_direccion ?? null,
                cli_pais || 'Ecuador',
                cli_ciudad ?? null
            ]
        )

        res.status(201).json({
            message: 'Cliente insertado correctamente',
            cli_id: result.insertId
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al insertar el cliente' })
    }
}

// MODIFICAR CLIENTE COMPLETO - PUT
export const putClientes = async (req, res) => {
    try {
        const {
            cli_identificacion,
            cli_nombre,
            cli_telefono,
            cli_correo,
            cli_direccion,
            cli_pais,
            cli_ciudad
        } = req.body

        if (
            cli_identificacion === undefined ||
            cli_nombre === undefined ||
            cli_telefono === undefined ||
            cli_correo === undefined ||
            cli_direccion === undefined ||
            cli_pais === undefined ||
            cli_ciudad === undefined
        ) {
            return res.status(400).json({
                message: 'Debe enviar todos los campos del cliente para PUT'
            })
        }

        const [cliente] = await conmysql.query(
            'SELECT cli_id FROM clientes WHERE cli_id = ?',
            [req.params.id]
        )

        if (cliente.length === 0) {
            return res.status(404).json({ message: 'Cliente no encontrado' })
        }

        await conmysql.query(
            `UPDATE clientes SET
            cli_identificacion = ?,
            cli_nombre = ?,
            cli_telefono = ?,
            cli_correo = ?,
            cli_direccion = ?,
            cli_pais = ?,
            cli_ciudad = ?
            WHERE cli_id = ?`,
            [
                cli_identificacion,
                cli_nombre,
                cli_telefono,
                cli_correo,
                cli_direccion,
                cli_pais || 'Ecuador',
                cli_ciudad,
                req.params.id
            ]
        )

        res.json({ message: 'Cliente actualizado correctamente' })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al actualizar el cliente' })
    }
}

// MODIFICAR CLIENTE PARCIALMENTE - PATCH
export const patchClientes = async (req, res) => {
    try {
        const camposPermitidos = [
            'cli_identificacion',
            'cli_nombre',
            'cli_telefono',
            'cli_correo',
            'cli_direccion',
            'cli_pais',
            'cli_ciudad'
        ]

        const campos = Object.keys(req.body).filter(
            campo => camposPermitidos.includes(campo)
        )

        if (campos.length === 0 || campos.length !== Object.keys(req.body).length) {
            return res.status(400).json({
                message: 'Envíe al menos un campo válido del cliente'
            })
        }

        const [cliente] = await conmysql.query(
            'SELECT cli_id FROM clientes WHERE cli_id = ?',
            [req.params.id]
        )

        if (cliente.length === 0) {
            return res.status(404).json({ message: 'Cliente no encontrado' })
        }

        const valores = campos.map(campo =>
            campo === 'cli_pais' ? (req.body[campo] || 'Ecuador') : req.body[campo]
        )
        const actualizaciones = campos.map(campo => `${campo} = ?`).join(', ')

        await conmysql.query(
            `UPDATE clientes SET ${actualizaciones} WHERE cli_id = ?`,
            [...valores, req.params.id]
        )

        res.json({ message: 'Cliente modificado parcialmente correctamente' })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al modificar el cliente' })
    }
}

// ELIMINAR CLIENTE - DELETE
export const deleteClientes = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'DELETE FROM clientes WHERE cli_id = ?',
            [req.params.id]
        )

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Cliente no encontrado' })
        }

        res.json({ message: 'Cliente eliminado correctamente' })
    } catch (error) {
        console.error(error)

        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'No se puede eliminar el cliente porque tiene pedidos relacionados'
            })
        }

        res.status(500).json({ message: 'Error al eliminar el cliente' })
    }
}