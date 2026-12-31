import { randomUUID } from 'node:crypto';
import { config } from '../config.js';

export interface InviteEmailPayload {
  to: string;
  inviterName: string;
  groupName: string;
  inviteUrl: string;
  suggestedValueCents: number;
  drawDate: string;
}

export interface EmailSendResult {
  delivered: boolean;
  provider: 'mock' | 'resend' | 'nodemailer';
  messageId: string;
  previewMessage: string;
}

export interface EmailProvider {
  sendInviteEmail(payload: InviteEmailPayload): Promise<EmailSendResult>;
}

function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

/**
 * Isolated mock provider for MVP / local development.
 * Logs the outgoing email cleanly without requiring external SMTP/API keys.
 */
class MockEmailProvider implements EmailProvider {
  async sendInviteEmail(payload: InviteEmailPayload): Promise<EmailSendResult> {
    const messageId = `mock_${randomUUID()}`;
    const valueLabel =
      payload.suggestedValueCents > 0
        ? formatBRL(payload.suggestedValueCents)
        : 'A combinar';

    const previewMessage = `Convite simulado enviado para ${payload.to} (${payload.groupName}).`;

    console.info(
      [
        '',
        '==================== [EMAIL MOCK - SorteioSeguro] ====================',
        `Message-ID: ${messageId}`,
        `From:       ${config.emailFrom}`,
        `To:         ${payload.to}`,
        `Subject:    🎁 Você foi convidado para o Amigo Secreto "${payload.groupName}"!`,
        `Corpo:      Olá! ${payload.inviterName} convidou você para o grupo "${payload.groupName}".`,
        `            Valor sugerido: ${valueLabel} | Data do sorteio: ${payload.drawDate}`,
        `            Entre pelo link: ${payload.inviteUrl}`,
        '=====================================================================',
        '',
      ].join('\n')
    );

    return {
      delivered: true,
      provider: 'mock',
      messageId,
      previewMessage,
    };
  }
}

/**
 * Example adapter ready for Resend API:
 * Set EMAIL_PROVIDER=resend and RESEND_API_KEY=... in your .env
 */
class ResendEmailProvider implements EmailProvider {
  async sendInviteEmail(payload: InviteEmailPayload): Promise<EmailSendResult> {
    if (!config.resendApiKey) {
      throw new Error('RESEND_API_KEY não configurada para o provedor Resend.');
    }

    const valueLabel =
      payload.suggestedValueCents > 0
        ? formatBRL(payload.suggestedValueCents)
        : 'A combinar';

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [payload.to],
        subject: `Você foi convidado para o Amigo Secreto "${payload.groupName}"!`,
        html: `
          <div style="font-family: sans-serif; color: #1c1917; max-width: 520px; margin: 0 auto;">
            <h2 style="color: #065f46;">🎁 Convite para ${payload.groupName}</h2>
            <p><strong>${payload.inviterName}</strong> convidou você para participar de um Amigo Secreto no <strong>SorteioSeguro</strong>.</p>
            <p><strong>Valor sugerido:</strong> ${valueLabel}<br/><strong>Data do sorteio:</strong> ${payload.drawDate}</p>
            <p style="margin: 24px 0;">
              <a href="${payload.inviteUrl}" style="background: #065f46; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 10px; font-weight: 600;">
                Entrar no Grupo
              </a>
            </p>
            <p style="font-size: 12px; color: #78716c;">Ou copie o link: ${payload.inviteUrl}</p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Falha ao enviar e-mail via Resend: ${errorText}`);
    }

    const data = (await response.json()) as { id?: string };

    return {
      delivered: true,
      provider: 'resend',
      messageId: data.id ?? randomUUID(),
      previewMessage: `Convite enviado por e-mail para ${payload.to}.`,
    };
  }
}

export function createEmailProvider(): EmailProvider {
  if (config.emailProvider === 'resend') {
    return new ResendEmailProvider();
  }
  // Future hook: add `if (config.emailProvider === 'nodemailer') return new NodemailerEmailProvider();`
  return new MockEmailProvider();
}

export const emailService = createEmailProvider();
