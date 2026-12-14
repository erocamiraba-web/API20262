import { conmysql } from '../bd.js';

const parseId = (idParam) => {
  const num = Number(idParam);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const parseNumeroSeguro = (valor, fallback) => {
  if (valor === undefined || valor === null || String(valor).trim() === '') {
    return fallback;
  }

  const normalizado = String(valor).replace(',', '.').trim();
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : fallback;
};

const parseActivo = (valor, fallback = 1) => {
  if (valor === true || valor === 'true') return 1;
  if (valor === false || valor === 'false') return 0;
  return parseNumeroSeguro(valor, fallback);
};

// Resuelve la ruta o URL de la imagen subida por multer
const resolverImagenSubida = (file) => {
  if (!file) return null;
  if (file.secure_url) return file.secure_url;
  if (file.path && (file.path.startsWith('http://') || file.path.startsWith('https://'))) {
    return file.path;
  }
  if (file.filename) {
    return `/uploads/${file.filename}`;
  }
  return null;
};

// LISTAR TODOS LOS PRODUCTOS - GET
export const getProductos = async (req, res) => {
  try {
    const soloActivos = req.query.activos === '1';

    const sql = soloActivos
      ? 'SELECT * FROM productos WHERE prod_activo = 1 ORDER BY prod_id DESC'
      : 'SELECT * FROM productos ORDER BY prod_id DESC';

    const [result] = await conmysql.query(sql);

    return res.json({
      ok: true,
      total: result.length,
      data: result
    });
  } catch (error) {
    console.error('Error en getProductos:', error);
    return res.status(500).json({
      ok: false,
      message: 'Error en el servidor',
      error: error.message
    });
  }
};

// BUSCAR PRODUCTO POR ID - GET
export const getProductosXID = async (req, res) => {
  try {
    const prodId = parseId(req.params.id);

    if (!prodId) {
      return res.status(400).json({
        ok: false,
        message: 'ID de producto inválido'
      });
    }

    const [result] = await conmysql.query(
      'SELECT * FROM productos WHERE prod_id = ?',
      [prodId]
    );

    if (result.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Producto no encontrado'
      });
    }

    return res.json({
      ok: true,
      total: result.length,
      data: result[0]
    });
  } catch (error) {
    console.error('Error en getProductosXID:', error);
    return res.status(500).json({
      ok: false,
      message: 'Error en el servidor',
      error: error.message
    });
  }
};

// INSERTAR PRODUCTO CON IMAGEN - POST
export const postProducto = async (req, res) => {
  try {
    const body = req.body || {};

    const {
      prod_codigo,
      prod_nombre,
      prod_descripcion,
      prod_stock,
      prod_stock_minimo,
      prod_precio,
      prod_activo
    } = body;

    if (
      !prod_codigo ||
      !String(prod_codigo).trim() ||
      !prod_nombre ||
      !String(prod_nombre).trim()
    ) {
      return res.status(400).json({
        ok: false,
        message: 'El código y el nombre del producto son obligatorios'
      });
    }

    const imagenSubida = resolverImagenSubida(req.file);
    const imagen =
      imagenSubida ||
      (body.prod_imagen && String(body.prod_imagen).trim() !== ''
        ? String(body.prod_imagen).trim()
        : null);

    const stockFinal = parseNumeroSeguro(prod_stock, 0);
    const stockMinimoFinal = parseNumeroSeguro(prod_stock_minimo, 5);
    const precioFinal = parseNumeroSeguro(prod_precio, 0);
    const activoFinal = parseActivo(prod_activo, 1);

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
        String(prod_codigo).trim(),
        String(prod_nombre).trim(),
        prod_descripcion && String(prod_descripcion).trim() !== ''
          ? String(prod_descripcion).trim()
          : null,
        stockFinal,
        stockMinimoFinal,
        precioFinal,
        activoFinal,
        imagen
      ]
    );

    return res.status(201).json({
      ok: true,
      id: result.insertId,
      prod_id: result.insertId,
      prod_imagen: imagen,
      message: 'Producto creado con éxito'
    });
  } catch (error) {
    console.error('Error al registrar producto:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un producto con ese código'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al registrar el producto',
      error: error.message
    });
  }
};

export const postProductos = postProducto;

// MODIFICAR PRODUCTO COMPLETO - PUT
export const putProductos = async (req, res) => {
  try {
    const prodId = parseId(req.params.id);

    if (!prodId) {
      return res.status(400).json({
        ok: false,
        message: 'ID de producto inválido'
      });
    }

    const [filas] = await conmysql.query(
      'SELECT * FROM productos WHERE prod_id = ?',
      [prodId]
    );

    if (filas.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Producto no encontrado'
      });
    }

    const actual = filas[0];
    const body = req.body || {};

    const {
      prod_codigo,
      prod_nombre,
      prod_descripcion,
      prod_stock,
      prod_stock_minimo,
      prod_precio,
      prod_activo
    } = body;

    // Conserva imagen anterior si no se envía un archivo nuevo
    const imagenSubida = resolverImagenSubida(req.file);
    const imagen = imagenSubida || actual.prod_imagen || null;

    const codigoFinal =
      prod_codigo !== undefined && String(prod_codigo).trim() !== ''
        ? String(prod_codigo).trim()
        : actual.prod_codigo;

    const nombreFinal =
      prod_nombre !== undefined && String(prod_nombre).trim() !== ''
        ? String(prod_nombre).trim()
        : actual.prod_nombre;

    const descripcionFinal =
      prod_descripcion !== undefined
        ? (String(prod_descripcion).trim() || null)
        : actual.prod_descripcion;

    const stockFinal = parseNumeroSeguro(prod_stock, Number(actual.prod_stock));
    const stockMinimoFinal = parseNumeroSeguro(
      prod_stock_minimo,
      Number(actual.prod_stock_minimo)
    );
    const precioFinal = parseNumeroSeguro(prod_precio, Number(actual.prod_precio));
    const activoFinal = parseActivo(prod_activo, Number(actual.prod_activo));

    await conmysql.query(
      `UPDATE productos SET
        prod_codigo = ?,
        prod_nombre = ?,
        prod_descripcion = ?,
        prod_stock = ?,
        prod_stock_minimo = ?,
        prod_precio = ?,
        prod_activo = ?,
        prod_imagen = ?
      WHERE prod_id = ?`,
      [
        codigoFinal,
        nombreFinal,
        descripcionFinal,
        stockFinal,
        stockMinimoFinal,
        precioFinal,
        activoFinal,
        imagen,
        prodId
      ]
    );

    return res.json({
      ok: true,
      message: 'Producto actualizado correctamente',
      prod_imagen: imagen
    });
  } catch (error) {
    console.error('Error en putProductos:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe otro producto con ese código'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al actualizar el producto',
      error: error.message
    });
  }
};

// MODIFICAR PRODUCTO PARCIALMENTE - PATCH
export const patchProductos = async (req, res) => {
  try {
    const prodId = parseId(req.params.id);

    if (!prodId) {
      return res.status(400).json({
        ok: false,
        message: 'ID de producto inválido'
      });
    }

    const body = req.body || {};
    const camposPermitidos = [
      'prod_codigo',
      'prod_nombre',
      'prod_descripcion',
      'prod_stock',
      'prod_stock_minimo',
      'prod_precio',
      'prod_activo',
      'prod_imagen'
    ];

    const campos = Object.keys(body).filter((campo) =>
      camposPermitidos.includes(campo)
    );

    const imagenSubida = resolverImagenSubida(req.file);
    if (imagenSubida) {
      body.prod_imagen = imagenSubida;
      if (!campos.includes('prod_imagen')) {
        campos.push('prod_imagen');
      }
    }

    if (campos.length === 0) {
      return res.status(400).json({
        ok: false,
        message: 'Envíe al menos un campo válido del producto'
      });
    }

    const [producto] = await conmysql.query(
      'SELECT prod_id FROM productos WHERE prod_id = ?',
      [prodId]
    );

    if (producto.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Producto no encontrado'
      });
    }

    const valores = campos.map((campo) => {
      const valor = body[campo];

      if (campo === 'prod_activo') {
        return parseActivo(valor);
      }

      if (['prod_stock', 'prod_stock_minimo', 'prod_precio'].includes(campo)) {
        return parseNumeroSeguro(valor, 0);
      }

      if (campo === 'prod_codigo' || campo === 'prod_nombre') {
        return String(valor).trim();
      }

      if (campo === 'prod_descripcion' || campo === 'prod_imagen') {
        return valor !== null && valor !== undefined && String(valor).trim() !== ''
          ? String(valor).trim()
          : null;
      }

      return valor;
    });

    const actualizaciones = campos.map((campo) => `${campo} = ?`).join(', ');

    await conmysql.query(
      `UPDATE productos SET ${actualizaciones} WHERE prod_id = ?`,
      [...valores, prodId]
    );

    return res.json({
      ok: true,
      message: 'Producto modificado correctamente'
    });
  } catch (error) {
    console.error('Error en patchProductos:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe otro producto con ese código'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al modificar el producto',
      error: error.message
    });
  }
};

// ELIMINAR PRODUCTO - DELETE
export const deleteProductos = async (req, res) => {
  try {
    const prodId = parseId(req.params.id);

    if (!prodId) {
      return res.status(400).json({
        ok: false,
        message: 'ID de producto inválido'
      });
    }

    const [result] = await conmysql.query(
      'DELETE FROM productos WHERE prod_id = ?',
      [prodId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Producto no encontrado'
      });
    }

    return res.json({
      ok: true,
      message: 'Producto eliminado correctamente'
    });
  } catch (error) {
    console.error('Error en deleteProductos:', error);

    if (
      error.code === 'ER_ROW_IS_REFERENCED_2' ||
      error.code === 'ER_ROW_IS_REFERENCED'
    ) {
      return res.status(409).json({
        ok: false,
        message:
          'No se puede eliminar el producto porque está relacionado con detalles de pedidos'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al eliminar el producto'
    });
  }
};