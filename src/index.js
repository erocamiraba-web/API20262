
import app from './app.js'
import { PORT } from './config.js'
import { conmysql } from './bd.js'

async function iniciarServidor() {
    try {
        const conexion = await conmysql.getConnection()

        console.log('¡Conexión con TiDB Cloud exitosa!')

        conexion.release()

        app.listen(PORT, () => {
            console.log('Servidor escuchando en el puerto:', PORT)
        })

    } catch (error) {
        console.error('Error al conectar con TiDB:', error.message)
        process.exit(1)
    }
}

iniciarServidor()
