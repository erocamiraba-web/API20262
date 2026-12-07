import jwt from 'jsonwebtoken'

export const verificarToken = (req, res, next) => {
    const authHeader = req.headers['authorization']

    if (!authHeader) {
        return res.status(401).json({ message: 'Token no proporcionado' })
    }

    // Espera el formato: "Bearer <token>"
    const partes = authHeader.split(' ')
    const token = partes.length === 2 && partes[0] === 'Bearer' ? partes[1] : authHeader

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        req.usuario = decoded
        next()
    } catch (error) {
        return res.status(401).json({ message: 'Token inválido o expirado' })
    }
}