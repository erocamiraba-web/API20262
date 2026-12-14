import express from 'express';
import cors from 'cors';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';

// Importar las rutas
import clientesRoutes from './routes/clientes.routes.js';
import productosRoutes from './routes/productos.routes.js';
import pedidosRoutes from './routes/pedidos.routes.js';
import loginRoutes from './routes/login.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Habilitar CORS
app.use(cors());

// Permitir recibir datos JSON y formularios urlencoded
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Publicar carpeta uploads (asegúrate de que coincida con upload.js)
const uploadsPath = path.resolve(__dirname, '../uploads');
console.log('Carpeta uploads expuesta:', uploadsPath);
app.use('/uploads', express.static(uploadsPath));

// Registrar las rutas
app.use('/api', clientesRoutes);
app.use('/api', productosRoutes);
app.use('/api', pedidosRoutes);
app.use('/api', loginRoutes);

// Middleware para rutas no encontradas
app.use((req, res) => {
  res.status(404).json({
    ok: false,
    message: 'Endpoint not found'
  });
});

// Middleware centralizado de manejo de errores
app.use((err, req, res, next) => {
  console.error('Error en Express:', err);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      ok: false,
      message: err.message
    });
  }

  if (err?.message?.includes('Solo se permiten imágenes')) {
    return res.status(400).json({
      ok: false,
      message: err.message
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      ok: false,
      message: 'JSON inválido en el cuerpo de la petición'
    });
  }

  return res.status(err.status || 500).json({
    ok: false,
    message: err.message || 'Error interno del servidor'
  });
});

export default app;