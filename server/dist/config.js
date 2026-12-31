import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET ?? 'sorteioseguro-dev-secret-change-in-production';
if (isProduction && !process.env.JWT_SECRET) {
    console.warn('[AVISO] JWT_SECRET não definido em produção. Defina a variável de ambiente JWT_SECRET com um segredo forte.');
}
export const config = {
    port: Number(process.env.PORT ?? 3001),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    isProduction,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    dbPath: process.env.DB_PATH ??
        path.resolve(__dirname, '..', 'data', 'sorteioseguro.db'),
    clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
    emailProvider: process.env.EMAIL_PROVIDER ?? 'mock',
    emailFrom: process.env.EMAIL_FROM ?? 'SorteioSeguro <convites@sorteioseguro.app>',
    resendApiKey: process.env.RESEND_API_KEY ?? '',
};
