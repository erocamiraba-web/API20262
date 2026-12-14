import { Router } from 'express';
import multer from 'multer';

import {
  getProductos,
  getProductosXID,
  postProducto,
  putProductos,
  patchProductos,
  deleteProductos
} from '../controladores/productosCtrl.js';

import upload from '../middlewares/upload.js';

const router = Router();

// Middleware opcional para manejar errores de Multer de forma limpia
const subirImagen = (req, res, next) => {
  upload.single('imagen')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      return res.status(400).json({
        ok: false,
        message: err.message
      });
    }

    return res.status(400).json({
      ok: false,
      message: err.message || 'Error al procesar la imagen'
    });
  });
};

// =====================================
// CONSULTAR TODOS LOS PRODUCTOS
// GET /api/productos
// =====================================
router.get('/productos', getProductos);

// =====================================
// CONSULTAR PRODUCTO POR ID
// GET /api/productos/:id
// =====================================
router.get('/productos/:id', getProductosXID);

// =====================================
// REGISTRAR PRODUCTO CON IMAGEN
// POST /api/productos
// =====================================
router.post('/productos', subirImagen, postProducto);

// =====================================
// ACTUALIZAR PRODUCTO CON IMAGEN
// PUT /api/productos/:id
// =====================================
router.put('/productos/:id', subirImagen, putProductos);

// =====================================
// ACTUALIZAR PRODUCTO PARCIALMENTE
// PATCH /api/productos/:id
// =====================================
router.patch('/productos/:id', subirImagen, patchProductos);

// =====================================
// ELIMINAR PRODUCTO
// DELETE /api/productos/:id
// =====================================
router.delete('/productos/:id', deleteProductos);

export default router;