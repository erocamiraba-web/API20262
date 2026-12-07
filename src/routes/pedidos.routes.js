import { Router } from 'express'
import {
    getPedidos,
    getPedidoXID,
    postPedido,
    patchPedido,
    deletePedido
} from '../controladores/pedidosCtrl.js'

const router = Router()

router.get('/pedidos', getPedidos)
router.get('/pedidos/:id', getPedidoXID)
router.post('/pedidos', postPedido)
router.patch('/pedidos/:id', patchPedido)
router.delete('/pedidos/:id', deletePedido)

export default router