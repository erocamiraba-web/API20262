
import { createPool } from 'mysql2/promise'
import {
    BD_HOST,
    BD_DATABASE,
    BD_USER,
    BD_PASSWORD,
    BD_PORT
} from './config.js'

export const conmysql = createPool({
    host: BD_HOST,
    database: BD_DATABASE,
    user: BD_USER,
    password: BD_PASSWORD,
    port: BD_PORT,
    ssl: {
        minVersion: 'TLSv1.2'
    },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
})
