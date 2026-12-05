import nodemailer from 'nodemailer';
import { env } from '../config/env.ts';

export function isEmailConfigured(): boolean {
  return Boolean(env.emailHost && env.emailFrom && env.appBaseUrl);
}

export async function sendPasswordResetEmail(params: {
  toEmail: string;
  recipientName: string;
  resetToken: string;
}): Promise<{ delivered: boolean }> {
  if (!isEmailConfigured()) {
    return { delivered: false };
  }

  const transporter = nodemailer.createTransport({
    host: env.emailHost,
    port: env.emailPort,
    secure: env.emailPort === 465,
    auth:
      env.emailUser && env.emailPassword
        ? { user: env.emailUser, pass: env.emailPassword }
        : undefined,
  });

  const resetUrl = `${env.appBaseUrl.replace(/\/+$/, '')}/?resetToken=${encodeURIComponent(params.resetToken)}`;

  await transporter.sendMail({
    from: env.emailFrom,
    to: params.toEmail,
    subject: 'Al-Bayan Holy Quran — Password Reset Request',
    text: [
      `As-salamu alaykum ${params.recipientName},`,
      '',
      'A password reset was requested for your Al-Bayan Holy Quran account.',
      `Open the link below within 30 minutes to choose a new password:`,
      resetUrl,
      '',
      'If you did not request this reset, you can safely ignore this message.',
    ].join('\n'),
    html: `
      <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; color: #141B18;">
        <h2 style="color: #064E3B;">Al-Bayan Holy Quran</h2>
        <p>As-salamu alaykum ${params.recipientName.replace(/[<>&"]/g, '')},</p>
        <p>A password reset was requested for your account. This link expires in 30 minutes and can only be used once:</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #064E3B; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 12px; color: #57534e;">If you did not request a password reset, you may ignore this email.</p>
      </div>
    `,
  });

  return { delivered: true };
}
