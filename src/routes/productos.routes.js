import { Router } from 'express';
import {
    getProductos,
    getProductosXID,
    postProductos,
    putProductos,
    patchProductos,
    deleteProductos
} from '../controladores/productosCtrl.js';
import upload from '../middlewares/upload.js';

const router = Router();

router.get('/productos', getProductos);
router.get('/productos/:id', getProductosXID);
router.post('/productos', upload.single('imagen'), postProductos);
router.put('/productos/:id', putProductos);
router.patch('/productos/:id', patchProductos);
router.delete('/productos/:id', deleteProductos);

export default router;