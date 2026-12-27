import nodemailer from 'nodemailer';
import { logger } from './logger.js';

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  if (host && user && pass) {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });
    try {
      await transporter.verify();
      logger.info({ host, user }, 'SMTP transporter verified and ready');
    } catch (err) {
      logger.error({ err: err.message, code: err.code }, 'SMTP transporter verification failed');
    }
    cachedTransporter = transporter;
    return cachedTransporter;
  }

  if (process.env.NODE_ENV === 'test') {
    cachedTransporter = nodemailer.createTransport({ jsonTransport: true });
    return cachedTransporter;
  }

  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    logger.info({ user: testAccount.user }, 'Initialized Nodemailer Ethereal test account');
  } catch {
    cachedTransporter = nodemailer.createTransport({ jsonTransport: true });
    logger.info('Initialized Nodemailer JSON transport fallback (offline dev)');
  }

  return cachedTransporter;
}

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const transporter = await getTransporter();
  const from = process.env.SMTP_FROM || 'Meridian Social <tushrrxx@gmail.com>';

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject: 'Reset your Meridian Social password',
      text: `Hi ${name || 'there'},\n\nWe received a request to reset your Meridian Social password.\nUse this link within 15 minutes:\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
          <h2 style="margin: 0 0 12px;">Reset your Meridian password</h2>
          <p style="margin: 0 0 16px; line-height: 1.5;">Hi ${name || 'there'}, we received a request to reset your Meridian Social password. This link expires in 15 minutes.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="display: inline-block; background: #111827; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">Reset Password</a>
          </p>
          <p style="margin: 0; font-size: 13px; color: #6b7280;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (Array.isArray(info.rejected) && info.rejected.length > 0) {
      logger.warn({ rejected: info.rejected }, 'Some email recipients were rejected');
    }

    const previewUrl = nodemailer.getTestMessageUrl(info) || null;
    if (previewUrl) {
      logger.info({ previewUrl, to }, 'Password reset email preview URL');
    } else if (process.env.NODE_ENV !== 'production') {
      logger.info({ messageId: info.messageId, to, resetUrl }, 'Password reset email dispatched');
    }

    return { messageId: info.messageId, previewUrl, rejected: info.rejected || [] };
  } catch (err) {
    switch (err.code) {
      case 'ECONNECTION':
      case 'ETIMEDOUT':
        logger.error({ code: err.code, err: err.message }, 'SMTP network error — retry later');
        break;
      case 'EAUTH':
        logger.error({ code: err.code, err: err.message }, 'SMTP authentication failed');
        break;
      case 'EENVELOPE':
        logger.error(
          { code: err.code, err: err.message, rejected: err.rejected || [] },
          'SMTP invalid envelope'
        );
        break;
      default:
        logger.error({ code: err.code, err: err.message }, 'SMTP send failed');
    }
    throw err;
  }
}
