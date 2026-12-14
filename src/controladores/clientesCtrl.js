import { conmysql } from '../bd.js';

// LISTAR TODOS LOS CLIENTES
export const getClientes = async (req, res) => {
  try {
    const [result] = await conmysql.query(
      'SELECT * FROM clientes ORDER BY cli_id DESC'
    );

    return res.json({
      ok: true,
      total: result.length,
      data: result
    });
  } catch (error) {
    console.error('Error en getClientes:', error);
    return res.status(500).json({
      ok: false,
      message: 'Error en el servidor',
      error: error.message
    });
  }
};

// BUSCAR CLIENTE POR ID
export const getClientesXID = async (req, res) => {
  try {
    const [result] = await conmysql.query(
      'SELECT * FROM clientes WHERE cli_id = ?',
      [req.params.id]
    );

    if (result.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Cliente no encontrado'
      });
    }

    return res.json({
      ok: true,
      total: result.length,
      data: result[0]
    });
  } catch (error) {
    console.error('Error en getClientesXID:', error);
    return res.status(500).json({
      ok: false,
      message: 'Error en el servidor',
      error: error.message
    });
  }
};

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
    } = req.body || {};

    if (!cli_identificacion || !String(cli_identificacion).trim() || !cli_nombre || !String(cli_nombre).trim()) {
      return res.status(400).json({
        ok: false,
        message: 'La identificación y el nombre son obligatorios'
      });
    }

    const [result] = await conmysql.query(
      `INSERT INTO clientes (
        cli_identificacion,
        cli_nombre,
        cli_telefono,
        cli_correo,
        cli_direccion,
        cli_pais,
        cli_ciudad
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        String(cli_identificacion).trim(),
        String(cli_nombre).trim(),
        cli_telefono ? String(cli_telefono).trim() : null,
        cli_correo ? String(cli_correo).trim() : null,
        cli_direccion ? String(cli_direccion).trim() : null,
        cli_pais && String(cli_pais).trim() ? String(cli_pais).trim() : 'Ecuador',
        cli_ciudad ? String(cli_ciudad).trim() : null
      ]
    );

    return res.status(201).json({
      ok: true,
      message: 'Cliente insertado correctamente',
      cli_id: result.insertId
    });
  } catch (error) {
    console.error('Error en postClientes:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un cliente registrado con esa identificación'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al insertar el cliente',
      error: error.message
    });
  }
};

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
    } = req.body || {};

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
        ok: false,
        message: 'Debe enviar todos los campos del cliente para PUT'
      });
    }

    const [cliente] = await conmysql.query(
      'SELECT cli_id FROM clientes WHERE cli_id = ?',
      [req.params.id]
    );

    if (cliente.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Cliente no encontrado'
      });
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
        String(cli_identificacion).trim(),
        String(cli_nombre).trim(),
        cli_telefono ?? null,
        cli_correo ?? null,
        cli_direccion ?? null,
        cli_pais && String(cli_pais).trim() ? String(cli_pais).trim() : 'Ecuador',
        cli_ciudad ?? null,
        req.params.id
      ]
    );

    return res.json({
      ok: true,
      message: 'Cliente actualizado correctamente'
    });
  } catch (error) {
    console.error('Error en putClientes:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe otro cliente con esa identificación'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al actualizar el cliente',
      error: error.message
    });
  }
};

// MODIFICAR CLIENTE PARCIALMENTE - PATCH
export const patchClientes = async (req, res) => {
  try {
    const body = req.body || {};
    const camposPermitidos = [
      'cli_identificacion',
      'cli_nombre',
      'cli_telefono',
      'cli_correo',
      'cli_direccion',
      'cli_pais',
      'cli_ciudad'
    ];

    const campos = Object.keys(body).filter((campo) =>
      camposPermitidos.includes(campo)
    );

    if (campos.length === 0 || campos.length !== Object.keys(body).length) {
      return res.status(400).json({
        ok: false,
        message: 'Envíe al menos un campo válido del cliente'
      });
    }

    const [cliente] = await conmysql.query(
      'SELECT cli_id FROM clientes WHERE cli_id = ?',
      [req.params.id]
    );

    if (cliente.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Cliente no encontrado'
      });
    }

    const valores = campos.map((campo) =>
      campo === 'cli_pais' ? (body[campo] || 'Ecuador') : body[campo]
    );
    const actualizaciones = campos.map((campo) => `${campo} = ?`).join(', ');

    await conmysql.query(
      `UPDATE clientes SET ${actualizaciones} WHERE cli_id = ?`,
      [...valores, req.params.id]
    );

    return res.json({
      ok: true,
      message: 'Cliente modificado parcialmente correctamente'
    });
  } catch (error) {
    console.error('Error en patchClientes:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe otro cliente con esa identificación'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al modificar el cliente',
      error: error.message
    });
  }
};

// ELIMINAR CLIENTE - DELETE
export const deleteClientes = async (req, res) => {
  try {
    const [result] = await conmysql.query(
      'DELETE FROM clientes WHERE cli_id = ?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        ok: false,
        message: 'Cliente no encontrado'
      });
    }

    return res.json({
      ok: true,
      message: 'Cliente eliminado correctamente'
    });
  } catch (error) {
    console.error('Error en deleteClientes:', error);

    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        ok: false,
        message: 'No se puede eliminar el cliente porque tiene pedidos relacionados'
      });
    }

    return res.status(500).json({
      ok: false,
      message: 'Error al eliminar el cliente',
      error: error.message
    });
  }
};