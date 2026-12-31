import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';
export function signToken(user) {
    return jwt.sign({
        sub: user.id,
        email: user.email,
        name: user.name,
    }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}
export function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Token de autenticação não fornecido.' });
        return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
        res.status(401).json({ error: 'Token de autenticação inválido.' });
        return;
    }
    try {
        const decoded = jwt.verify(token, config.jwtSecret);
        const user = db
            .prepare('SELECT id, name, email FROM users WHERE id = ?')
            .get(decoded.sub);
        if (!user) {
            res.status(401).json({ error: 'Sessão expirada ou usuário não encontrado.' });
            return;
        }
        req.user = user;
        next();
    }
    catch {
        res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    }
}
export function optionalAuth(req, _res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        next();
        return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
        next();
        return;
    }
    try {
        const decoded = jwt.verify(token, config.jwtSecret);
        const user = db
            .prepare('SELECT id, name, email FROM users WHERE id = ?')
            .get(decoded.sub);
        if (user) {
            req.user = user;
        }
    }
    catch {
        // Ignore invalid/expired token for public routes with optional personalization
    }
    next();
}
