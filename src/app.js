import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'

// Importar las rutas
import clientesRoutes from './routes/clientes.routes.js'
import productosRoutes from './routes/productos.routes.js'
import pedidosRoutes from './routes/pedidos.routes.js'
import loginRoutes from './routes/login.routes.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()

// Habilitar CORS
app.use(cors())

// Permitir recibir datos JSON
app.use(express.json())

// Hacer pública la carpeta uploads (antes de las rutas)
const uploadsPath = path.resolve(__dirname, '../uploads')
console.log('Carpeta uploads expuesta:', uploadsPath)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))

// Registrar las rutas
app.use('/api', clientesRoutes)
app.use('/api', productosRoutes)
app.use('/api', pedidosRoutes)
app.use('/api', loginRoutes)

// Middleware para rutas no encontradas
app.use((req, res) => {
    res.status(404).json({
        message: 'Endpoint not found'
    })
})

export default app