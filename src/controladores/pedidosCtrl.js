import { conmysql } from '../bd.js'

// LISTAR TODOS LOS PEDIDOS (CON CLIENTE, USUARIO Y TOTAL CALCULADO)
export const getPedidos = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            `SELECT
                p.ped_id,
                p.ped_numero,
                p.cli_id,
                c.cli_nombre,
                c.cli_identificacion,
                p.usr_id,
                u.usr_nombre AS vendedor,
                p.ped_fecha,
                p.ped_estado,
                p.ped_observacion,
                p.ped_fecha_actualizacion,
                COALESCE(SUM(d.det_subtotal), 0) AS total
             FROM pedidos p
             INNER JOIN clientes c ON p.cli_id = c.cli_id
             INNER JOIN usuarios u ON p.usr_id = u.usr_id
             LEFT JOIN pedidos_detalle d ON p.ped_id = d.ped_id
             GROUP BY p.ped_id
             ORDER BY p.ped_id DESC`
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

// BUSCAR PEDIDO POR ID (INCLUYENDO SUS DETALLES)
export const getPedidoXID = async (req, res) => {
    try {
        const [pedidos] = await conmysql.query(
            `SELECT
                p.ped_id,
                p.ped_numero,
                p.cli_id,
                c.cli_nombre,
                c.cli_identificacion,
                p.usr_id,
                u.usr_nombre AS vendedor,
                p.ped_fecha,
                p.ped_estado,
                p.ped_observacion,
                p.ped_fecha_actualizacion
             FROM pedidos p
             INNER JOIN clientes c ON p.cli_id = c.cli_id
             INNER JOIN usuarios u ON p.usr_id = u.usr_id
             WHERE p.ped_id = ?`,
            [req.params.id]
        )

        if (pedidos.length === 0) {
            return res.status(404).json({
                message: 'Pedido no encontrado'
            })
        }

        const [detalles] = await conmysql.query(
            `SELECT
                d.det_id,
                d.ped_id,
                d.prod_id,
                pr.prod_codigo,
                pr.prod_nombre,
                d.det_cantidad,
                d.det_precio,
                d.det_subtotal
             FROM pedidos_detalle d
             INNER JOIN productos pr ON d.prod_id = pr.prod_id
             WHERE d.ped_id = ?
             ORDER BY d.det_id`,
            [req.params.id]
        )

        const total = detalles.reduce(
            (acc, item) => acc + Number(item.det_subtotal || 0),
            0
        )

        res.json({
            data: {
                ...pedidos[0],
                total,
                detalles
            }
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error en el servidor' })
    }
}

// CREAR PEDIDO + DETALLES (CON TRANSACCIÓN) - POST
export const postPedido = async (req, res) => {
    const conexion = await conmysql.getConnection()

    try {
        const {
            ped_numero,
            cli_id,
            usr_id,
            ped_estado,
            ped_observacion,
            detalles
        } = req.body

        if (!ped_numero || !cli_id || !usr_id) {
            conexion.release()
            return res.status(400).json({
                message: 'ped_numero, cli_id y usr_id son obligatorios'
            })
        }

        if (!Array.isArray(detalles) || detalles.length === 0) {
            conexion.release()
            return res.status(400).json({
                message: 'Debe enviar al menos un producto en detalles'
            })
        }

        await conexion.beginTransaction()

        const [resultPedido] = await conexion.query(
            `INSERT INTO pedidos
                (ped_numero, cli_id, usr_id, ped_estado, ped_observacion)
             VALUES (?, ?, ?, ?, ?)`,
            [
                ped_numero,
                cli_id,
                usr_id,
                ped_estado ?? 'PENDIENTE',
                ped_observacion ?? null
            ]
        )

        const ped_id = resultPedido.insertId

        for (const item of detalles) {
            if (!item.prod_id || !item.det_cantidad || item.det_cantidad <= 0) {
                throw new Error('Cada detalle debe incluir prod_id y det_cantidad mayor a 0')
            }

            let precioUnitario = item.det_precio

            if (precioUnitario === undefined || precioUnitario === null) {
                const [prodRows] = await conexion.query(
                    'SELECT prod_precio FROM productos WHERE prod_id = ?',
                    [item.prod_id]
                )
                if (prodRows.length === 0) {
                    throw new Error(`Producto con id ${item.prod_id} no encontrado`)
                }
                precioUnitario = prodRows[0].prod_precio
            }

            await conexion.query(
                `INSERT INTO pedidos_detalle
                    (ped_id, prod_id, det_cantidad, det_precio)
                 VALUES (?, ?, ?, ?)`,
                [ped_id, item.prod_id, item.det_cantidad, precioUnitario]
            )
        }

        await conexion.commit()
        conexion.release()

        return res.status(201).json({
            message: 'Pedido registrado correctamente',
            ped_id
        })
    } catch (error) {
        await conexion.rollback()
        conexion.release()
        console.error(error)

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Ya existe un pedido con ese ped_numero'
            })
        }

        return res.status(500).json({
            message: error.message || 'Error al registrar el pedido'
        })
    }
}

// ACTUALIZAR ESTADO Y/O OBSERVACIÓN DEL PEDIDO - PUT / PATCH
export const patchPedido = async (req, res) => {
    try {
        const estadosValidos = ['PENDIENTE', 'APROBADO', 'ENTREGADO', 'ANULADO']
        const { ped_estado, ped_observacion } = req.body

        if (ped_estado === undefined && ped_observacion === undefined) {
            return res.status(400).json({
                message: 'Envíe ped_estado o ped_observacion para actualizar'
            })
        }

        if (ped_estado !== undefined && !estadosValidos.includes(ped_estado)) {
            return res.status(400).json({
                message: `Estado inválido. Use uno de: ${estadosValidos.join(', ')}`
            })
        }

        const [pedido] = await conmysql.query(
            'SELECT ped_id FROM pedidos WHERE ped_id = ?',
            [req.params.id]
        )

        if (pedido.length === 0) {
            return res.status(404).json({ message: 'Pedido no encontrado' })
        }

        const campos = []
        const valores = []

        if (ped_estado !== undefined) {
            campos.push('ped_estado = ?')
            valores.push(ped_estado)
        }

        if (ped_observacion !== undefined) {
            campos.push('ped_observacion = ?')
            valores.push(ped_observacion)
        }

        valores.push(req.params.id)

        await conmysql.query(
            `UPDATE pedidos SET ${campos.join(', ')} WHERE ped_id = ?`,
            valores
        )

        res.json({ message: 'Pedido actualizado correctamente' })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al actualizar el pedido' })
    }
}

// ELIMINAR PEDIDO (ELIMINA SUS DETALLES POR ON DELETE CASCADE) - DELETE
export const deletePedido = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'DELETE FROM pedidos WHERE ped_id = ?',
            [req.params.id]
        )

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Pedido no encontrado' })
        }

        res.json({ message: 'Pedido eliminado correctamente' })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al eliminar el pedido' })
    }
}