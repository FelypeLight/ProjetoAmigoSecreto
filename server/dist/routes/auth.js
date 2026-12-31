import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
export const authRouter = Router();
const registerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Informe seu nome com pelo menos 2 caracteres.')
        .max(80, 'O nome pode ter no máximo 80 caracteres.'),
    email: z
        .string()
        .trim()
        .toLowerCase()
        .email('Informe um endereço de e-mail válido.')
        .max(160, 'E-mail muito longo.'),
    password: z
        .string()
        .min(6, 'A senha deve ter pelo menos 6 caracteres.')
        .max(100, 'A senha pode ter no máximo 100 caracteres.'),
});
const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .toLowerCase()
        .email('Informe um endereço de e-mail válido.'),
    password: z.string().min(1, 'Informe sua senha.'),
});
authRouter.post('/register', async (req, res, next) => {
    try {
        const parsed = registerSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({
                error: parsed.error.issues[0]?.message ?? 'Dados de cadastro inválidos.',
            });
            return;
        }
        const { name, email, password } = parsed.data;
        const existing = db
            .prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE')
            .get(email);
        if (existing) {
            res.status(409).json({
                error: 'Este e-mail já está cadastrado. Tente fazer login.',
            });
            return;
        }
        const passwordHash = await bcrypt.hash(password, 10);
        const id = randomUUID();
        db.prepare('INSERT INTO users (id, name, email, passwordHash) VALUES (?, ?, ?, ?)').run(id, name, email, passwordHash);
        const user = { id, name, email };
        const token = signToken(user);
        res.status(201).json({ token, user });
    }
    catch (err) {
        next(err);
    }
});
authRouter.post('/login', async (req, res, next) => {
    try {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({
                error: parsed.error.issues[0]?.message ?? 'Credenciais inválidas.',
            });
            return;
        }
        const { email, password } = parsed.data;
        const userRow = db
            .prepare('SELECT id, name, email, passwordHash, createdAt FROM users WHERE email = ? COLLATE NOCASE')
            .get(email);
        if (!userRow) {
            res.status(401).json({ error: 'E-mail ou senha incorretos.' });
            return;
        }
        const validPassword = await bcrypt.compare(password, userRow.passwordHash);
        if (!validPassword) {
            res.status(401).json({ error: 'E-mail ou senha incorretos.' });
            return;
        }
        const user = { id: userRow.id, name: userRow.name, email: userRow.email };
        const token = signToken(user);
        res.json({ token, user });
    }
    catch (err) {
        next(err);
    }
});
authRouter.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
});
