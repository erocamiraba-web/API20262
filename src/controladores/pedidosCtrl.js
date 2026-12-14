
import { conmysql } from '../bd.js'

const parseId = (idParam) => {
    const num = Number(idParam)
    return Number.isInteger(num) && num > 0 ? num : null
}

const parseNumeroSeguro = (valor, fallback = 0) => {
    if (valor === undefined || valor === null || String(valor).trim() === '') {
        return fallback
    }

    const num = Number(valor)
    return Number.isFinite(num) ? num : fallback
}

// LISTAR TODOS LOS PEDIDOS - GET
export const getPedidos = async (req, res) => {
    try {
        const sql = `
            SELECT
                p.ped_id,
                p.ped_numero,
                p.cli_id,
                c.cli_nombre,
                c.cli_apellido,
                p.usr_id,
                p.ped_estado,
                p.ped_observacion,
                p.ped_fecha,
                COALESCE(SUM(d.det_cantidad * d.det_precio), 0) AS total
            FROM pedidos p
            LEFT JOIN clientes c ON p.cli_id = c.cli_id
            LEFT JOIN pedidos_detalle d ON p.ped_id = d.ped_id
            GROUP BY
                p.ped_id,
                p.ped_numero,
                p.cli_id,
                c.cli_nombre,
                c.cli_apellido,
                p.usr_id,
                p.ped_estado,
                p.ped_observacion,
                p.ped_fecha
            ORDER BY p.ped_id DESC
        `

        const [result] = await conmysql.query(sql)

        return res.json({
            ok: true,
            total: result.length,
            data: result
        })

    } catch (error) {
        console.error('Error en getPedidos:', error)

        return res.status(500).json({
            ok: false,
            message: 'Error en el servidor al listar pedidos',
            error: error.message
        })
    }
}


// BUSCAR PEDIDO POR ID - GET
export const getPedidoXID = async (req, res) => {
    try {
        const pedId = parseId(req.params.id)

        if (!pedId) {
            return res.status(400).json({
                ok: false,
                message: 'ID de pedido inválido'
            })
        }

        const [pedidoRows] = await conmysql.query(
            `SELECT
                p.ped_id,
                p.ped_numero,
                p.cli_id,
                c.cli_nombre,
                c.cli_apellido,
                p.usr_id,
                p.ped_estado,
                p.ped_observacion,
                p.ped_fecha
             FROM pedidos p
             LEFT JOIN clientes c ON p.cli_id = c.cli_id
             WHERE p.ped_id = ?`,
            [pedId]
        )

        if (pedidoRows.length === 0) {
            return res.status(404).json({
                ok: false,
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
                (d.det_cantidad * d.det_precio) AS subtotal
             FROM pedidos_detalle d
             LEFT JOIN productos pr ON d.prod_id = pr.prod_id
             WHERE d.ped_id = ?`,
            [pedId]
        )

        return res.json({
            ok: true,
            data: {
                ...pedidoRows[0],
                detalles
            }
        })

    } catch (error) {
        console.error('Error en getPedidoXID:', error)

        return res.status(500).json({
            ok: false,
            message: 'Error en el servidor al consultar el pedido'
        })
    }
}


// REGISTRAR PEDIDO Y DETALLES - POST
export const postPedido = async (req, res) => {
    let conexion = null
    let transaccionActiva = false

    try {
        conexion = await conmysql.getConnection()

        const body = req.body || {}

        const {
            ped_numero,
            cli_id,
            usr_id,
            ped_estado,
            ped_observacion,
            detalles
        } = body

        const cliIdNum = parseId(cli_id)
        const usrIdNum = parseId(usr_id)

        if (!cliIdNum || !usrIdNum) {
            return res.status(400).json({
                ok: false,
                message: 'cli_id y usr_id válidos son obligatorios'
            })
        }

        if (!Array.isArray(detalles) || detalles.length === 0) {
            return res.status(400).json({
                ok: false,
                message: 'Debe enviar al menos un producto en detalles'
            })
        }

        await conexion.beginTransaction()
        transaccionActiva = true

        let numeroPedido = ped_numero
            ? String(ped_numero).trim()
            : ''

        if (!numeroPedido) {
            const anio = new Date().getFullYear()

            const [[maxRow]] = await conexion.query(
                'SELECT COALESCE(MAX(ped_id), 0) + 1 AS siguiente FROM pedidos'
            )

            numeroPedido = `PED-${anio}-${String(maxRow.siguiente).padStart(4, '0')}`
        }

        const estadoFinal =
            ped_estado !== undefined && String(ped_estado).trim() !== ''
                ? String(ped_estado).trim()
                : 'PENDIENTE'

        const observacionFinal =
            ped_observacion !== undefined &&
            ped_observacion !== null &&
            String(ped_observacion).trim() !== ''
                ? String(ped_observacion).trim()
                : null

        const [resultPedido] = await conexion.query(
            `INSERT INTO pedidos
                (ped_numero, cli_id, usr_id, ped_estado, ped_observacion)
             VALUES (?, ?, ?, ?, ?)`,
            [
                numeroPedido,
                cliIdNum,
                usrIdNum,
                estadoFinal,
                observacionFinal
            ]
        )

        const ped_id = resultPedido.insertId

        for (const item of detalles) {

            const prodId = parseId(item.prod_id)
            const cantidad = Number(item.det_cantidad)

            if (
                !prodId ||
                !Number.isInteger(cantidad) ||
                cantidad <= 0
            ) {
                throw new Error(
                    'Cada detalle debe incluir un prod_id válido y una cantidad entera mayor a 0'
                )
            }

            const [prodRows] = await conexion.query(
                `SELECT
                    prod_id,
                    prod_nombre,
                    prod_precio,
                    prod_stock,
                    prod_activo
                 FROM productos
                 WHERE prod_id = ?
                 FOR UPDATE`,
                [prodId]
            )

            if (prodRows.length === 0) {
                throw new Error(`Producto con ID ${prodId} no encontrado`)
            }

            const producto = prodRows[0]

            if (Number(producto.prod_activo) !== 1) {
                throw new Error(
                    `El producto "${producto.prod_nombre}" no está activo`
                )
            }

            if (Number(producto.prod_stock) < cantidad) {
                throw new Error(
                    `Stock insuficiente para "${producto.prod_nombre}". Stock actual: ${producto.prod_stock}`
                )
            }

            const precioUnitario =
                item.det_precio !== undefined &&
                item.det_precio !== null &&
                String(item.det_precio).trim() !== ''
                    ? Number(item.det_precio)
                    : Number(producto.prod_precio)

            if (!Number.isFinite(precioUnitario) || precioUnitario < 0) {
                throw new Error('El precio del producto no es válido')
            }

            await conexion.query(
                `INSERT INTO pedidos_detalle
                    (ped_id, prod_id, det_cantidad, det_precio)
                 VALUES (?, ?, ?, ?)`,
                [
                    ped_id,
                    prodId,
                    cantidad,
                    precioUnitario
                ]
            )

            await conexion.query(
                `UPDATE productos
                 SET prod_stock = prod_stock - ?
                 WHERE prod_id = ?`,
                [cantidad, prodId]
            )
        }

        await conexion.commit()
        transaccionActiva = false

        return res.status(201).json({
            ok: true,
            message: 'Pedido registrado correctamente',
            ped_id,
            ped_numero: numeroPedido
        })

    } catch (error) {

        if (transaccionActiva && conexion) {
            try {
                await conexion.rollback()
            } catch (rbError) {
                console.error('Error en rollback:', rbError)
            }
        }

        console.error('Error en postPedido:', error)

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                ok: false,
                message: 'Ya existe un pedido con ese número'
            })
        }

        return res.status(
            error.code ? 500 : 400
        ).json({
            ok: false,
            message: error.message || 'Error al registrar el pedido'
        })

    } finally {
        if (conexion) {
            conexion.release()
        }
    }
}


// ACTUALIZAR PEDIDO - PUT
export const putPedido = async (req, res) => {
    try {
        const pedId = parseId(req.params.id)

        if (!pedId) {
            return res.status(400).json({
                ok: false,
                message: 'ID de pedido inválido'
            })
        }

        const [filas] = await conmysql.query(
            'SELECT * FROM pedidos WHERE ped_id = ?',
            [pedId]
        )

        if (filas.length === 0) {
            return res.status(404).json({
                ok: false,
                message: 'Pedido no encontrado'
            })
        }

        const actual = filas[0]
        const body = req.body || {}

        const { ped_estado, ped_observacion } = body

        const estadoFinal =
            ped_estado !== undefined &&
            String(ped_estado).trim() !== ''
                ? String(ped_estado).trim()
                : actual.ped_estado

        const observacionFinal =
            ped_observacion !== undefined
                ? (
                    ped_observacion !== null &&
                    String(ped_observacion).trim() !== ''
                        ? String(ped_observacion).trim()
                        : null
                )
                : actual.ped_observacion

        await conmysql.query(
            `UPDATE pedidos
             SET ped_estado = ?, ped_observacion = ?
             WHERE ped_id = ?`,
            [
                estadoFinal,
                observacionFinal,
                pedId
            ]
        )

        return res.json({
            ok: true,
            message: 'Pedido actualizado correctamente'
        })

    } catch (error) {
        console.error('Error en putPedido:', error)

        return res.status(500).json({
            ok: false,
            message: 'Error al actualizar el pedido'
        })
    }
}


// MODIFICAR PEDIDO PARCIALMENTE - PATCH
export const patchPedido = async (req, res) => {
    try {
        const pedId = parseId(req.params.id)

        if (!pedId) {
            return res.status(400).json({
                ok: false,
                message: 'ID de pedido inválido'
            })
        }

        const body = req.body || {}

        const camposPermitidos = [
            'ped_estado',
            'ped_observacion'
        ]

        const keysBody = Object.keys(body)

        const campos = keysBody.filter(
            campo => camposPermitidos.includes(campo)
        )

        if (
            campos.length === 0 ||
            campos.length !== keysBody.length
        ) {
            return res.status(400).json({
                ok: false,
                message: 'Envíe al menos un campo válido: ped_estado o ped_observacion'
            })
        }

        const [filas] = await conmysql.query(
            'SELECT ped_id FROM pedidos WHERE ped_id = ?',
            [pedId]
        )

        if (filas.length === 0) {
            return res.status(404).json({
                ok: false,
                message: 'Pedido no encontrado'
            })
        }

        const valores = campos.map(campo => {
            const val = body[campo]

            if (campo === 'ped_estado') {
                if (val === null || String(val).trim() === '') {
                    throw new Error('El estado del pedido no puede estar vacío')
                }

                return String(val).trim()
            }

            if (campo === 'ped_observacion') {
                return val !== null &&
                    val !== undefined &&
                    String(val).trim() !== ''
                        ? String(val).trim()
                        : null
            }

            return val
        })

        const actualizaciones = campos
            .map(campo => `${campo} = ?`)
            .join(', ')

        await conmysql.query(
            `UPDATE pedidos
             SET ${actualizaciones}
             WHERE ped_id = ?`,
            [...valores, pedId]
        )

        return res.json({
            ok: true,
            message: 'Pedido modificado parcialmente correctamente'
        })

    } catch (error) {
        console.error('Error en patchPedido:', error)

        return res.status(400).json({
            ok: false,
            message: error.message || 'Error al modificar el pedido'
        })
    }
}


// ELIMINAR PEDIDO Y DEVOLVER STOCK - DELETE
export const deletePedido = async (req, res) => {
    let conexion = null
    let transaccionActiva = false

    try {
        const pedId = parseId(req.params.id)

        if (!pedId) {
            return res.status(400).json({
                ok: false,
                message: 'ID de pedido inválido'
            })
        }

        conexion = await conmysql.getConnection()

        await conexion.beginTransaction()
        transaccionActiva = true

        const [pedidoRows] = await conexion.query(
            `SELECT ped_id
             FROM pedidos
             WHERE ped_id = ?
             FOR UPDATE`,
            [pedId]
        )

        if (pedidoRows.length === 0) {
            await conexion.rollback()
            transaccionActiva = false

            return res.status(404).json({
                ok: false,
                message: 'Pedido no encontrado'
            })
        }

        const [detalles] = await conexion.query(
            `SELECT prod_id, det_cantidad
             FROM pedidos_detalle
             WHERE ped_id = ?`,
            [pedId]
        )

        for (const det of detalles) {
            await conexion.query(
                `UPDATE productos
                 SET prod_stock = prod_stock + ?
                 WHERE prod_id = ?`,
                [
                    Number(det.det_cantidad),
                    Number(det.prod_id)
                ]
            )
        }

        await conexion.query(
            'DELETE FROM pedidos_detalle WHERE ped_id = ?',
            [pedId]
        )

        await conexion.query(
            'DELETE FROM pedidos WHERE ped_id = ?',
            [pedId]
        )

        await conexion.commit()
        transaccionActiva = false

        return res.json({
            ok: true,
            message: 'Pedido eliminado correctamente'
        })

    } catch (error) {

        if (transaccionActiva && conexion) {
            try {
                await conexion.rollback()
            } catch (rbError) {
                console.error('Error en rollback:', rbError)
            }
        }

        console.error('Error en deletePedido:', error)

        return res.status(500).json({
            ok: false,
            message: 'Error al eliminar el pedido',
            error: error.message
        })

    } finally {
        if (conexion) {
            conexion.release()
        }
    }
}
