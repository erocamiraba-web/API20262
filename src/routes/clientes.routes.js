
import { Router } from 'express'
import { verificarToken } from '../middlewares/authJwt.js'

import {
    getClientes,
    getClientesXID,
    postClientes,
    putClientes,
    patchClientes,
    deleteClientes
} from '../controladores/clientesCtrl.js'

const router = Router()

router.get('/clientes', getClientes)
router.get('/clientes/:id', getClientesXID)
router.post('/clientes', postClientes)
router.put('/clientes/:id', putClientes)
router.patch('/clientes/:id', patchClientes)
router.delete('/clientes/:id', deleteClientes)
router.get('/clientes', verificarToken, getClientes)

export default router
