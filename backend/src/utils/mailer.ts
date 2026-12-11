import nodemailer from 'nodemailer';

export async function sendAuthEmail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ delivered: boolean; channel: 'smtp' | 'dev-log' }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM || 'AeroTwin Security <no-reply@aerotwin.ai>';

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
      return { delivered: true, channel: 'smtp' };
    } catch (err) {
      console.error('SMTP email dispatch error:', err);
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    console.log(`📧 [Auth Email -> ${options.to}] ${options.subject}\n${options.text}`);
  }
  return { delivered: false, channel: 'dev-log' };
}
