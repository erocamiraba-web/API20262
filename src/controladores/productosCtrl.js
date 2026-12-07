
import { conmysql } from '../bd.js'

// LISTAR TODOS LOS PRODUCTOS
export const getProductos = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'SELECT * FROM productos'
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

// BUSCAR PRODUCTO POR ID
export const getProductosXID = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'SELECT * FROM productos WHERE prod_id = ?',
            [req.params.id]
        )

        if (result.length === 0) {
            return res.status(404).json({
                message: 'Producto no encontrado'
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

// INSERTAR PRODUCTO - POST
export const postProductos = async (req, res) => {
    try {
        const {
            prod_codigo,
            prod_nombre,
            prod_stock,
            prod_precio,
            prod_activo,
            prod_imagen
        } = req.body

        if (!prod_codigo || !prod_nombre) {
            return res.status(400).json({
                message: 'El código y el nombre del producto son obligatorios'
            })
        }
        
        const [result] = await conmysql.query(
            `INSERT INTO productos
            (prod_codigo, prod_nombre, prod_stock, prod_precio,
            prod_activo, prod_imagen)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                prod_codigo,
                prod_nombre,
                prod_stock ?? 100,
                prod_precio ?? 0,
                prod_activo ?? 1,
                prod_imagen ?? null
            ]
        )

        res.status(201).json({
            message: 'Producto insertado correctamente',
            prod_id: result.insertId
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al insertar el producto' })
    }
}

// MODIFICAR PRODUCTO COMPLETO - PUT
export const putProductos = async (req, res) => {
    try {
        const {
            prod_codigo,
            prod_nombre,
            prod_stock,
            prod_precio,
            prod_activo,
            prod_imagen
        } = req.body

        if (
            prod_codigo === undefined ||
            prod_nombre === undefined ||
            prod_stock === undefined ||
            prod_precio === undefined ||
            prod_activo === undefined ||
            prod_imagen === undefined
        ) {
            return res.status(400).json({
                message: 'Debe enviar todos los campos del producto para PUT'
            })
        }

        const [producto] = await conmysql.query(
            'SELECT prod_id FROM productos WHERE prod_id = ?',
            [req.params.id]
        )

        if (producto.length === 0) {
            return res.status(404).json({ message: 'Producto no encontrado' })
        }

        await conmysql.query(
            `UPDATE productos SET
            prod_codigo = ?,
            prod_nombre = ?,
            prod_stock = ?,
            prod_precio = ?,
            prod_activo = ?,
            prod_imagen = ?
            WHERE prod_id = ?`,
            [
                prod_codigo,
                prod_nombre,
                prod_stock,
                prod_precio,
                prod_activo,
                prod_imagen,
                req.params.id
            ]
        )

        res.json({ message: 'Producto actualizado correctamente' })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al actualizar el producto' })
    }
}

// MODIFICAR PRODUCTO PARCIALMENTE - PATCH
export const patchProductos = async (req, res) => {
    try {
        const camposPermitidos = [
            'prod_codigo',
            'prod_nombre',
            'prod_stock',
            'prod_precio',
            'prod_activo',
            'prod_imagen'
        ]

        const campos = Object.keys(req.body).filter(
            campo => camposPermitidos.includes(campo)
        )

        if (campos.length === 0 || campos.length !== Object.keys(req.body).length) {
            return res.status(400).json({
                message: 'Envíe al menos un campo válido del producto'
            })
        }

        const [producto] = await conmysql.query(
            'SELECT prod_id FROM productos WHERE prod_id = ?',
            [req.params.id]
        )

        if (producto.length === 0) {
            return res.status(404).json({ message: 'Producto no encontrado' })
        }

        const valores = campos.map(campo => req.body[campo])
        const actualizaciones = campos.map(campo => `${campo} = ?`).join(', ')

        await conmysql.query(
            `UPDATE productos SET ${actualizaciones} WHERE prod_id = ?`,
            [...valores, req.params.id]
        )

        res.json({ message: 'Producto modificado parcialmente correctamente' })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: 'Error al modificar el producto' })
    }
}

// ELIMINAR PRODUCTO - DELETE
export const deleteProductos = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'DELETE FROM productos WHERE prod_id = ?',
            [req.params.id]
        )

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Producto no encontrado' })
        }

        res.json({ message: 'Producto eliminado correctamente' })
    } catch (error) {
        console.error(error)

        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'No se puede eliminar el producto porque está relacionado con detalles de pedidos'
            })
        }

        res.status(500).json({ message: 'Error al eliminar el producto' })
    }
}

export const postProducto = async (req, res) => {
    try {
        const {
            prod_codigo,
            prod_nombre,
            prod_descripcion,
            prod_stock,
            prod_stock_minimo,
            prod_precio,
            prod_activo
        } = req.body;

        // Obtener nombre de la imagen
        const imagen = req.file
            ? `/uploads/${req.file.filename}`
            : null;

        console.log("Datos del producto:", req.body);
        console.log("Archivo de imagen:", req.file);

        // Insertar producto
        const [result] = await conmysql.query(
            `INSERT INTO productos (
                prod_codigo,
                prod_nombre,
                prod_descripcion,
                prod_stock,
                prod_stock_minimo,
                prod_precio,
                prod_activo,
                prod_imagen
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                prod_codigo,
                prod_nombre,
                prod_descripcion,
                prod_stock,
                prod_stock_minimo,
                prod_precio,
                prod_activo,
                imagen
            ]
        );

        return res.status(201).json({
            ok: true,
            id: result.insertId,
            message: "Producto creado con éxito",
           
        });

    } catch (error) {
        console.error("Error al registrar producto:", error);

        return res.status(500).json({
            ok: false,
            message: "Error al registrar el producto",
            error: error.message
        });
    }
};
