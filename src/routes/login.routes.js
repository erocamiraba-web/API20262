import { Router } from 'express'
import { loginUsuario } from '../controladores/loginCtrl.js'

const router = Router()

router.post('/login', loginUsuario)

export default router