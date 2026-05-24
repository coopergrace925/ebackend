import nodemailer from 'nodemailer';
import { config } from '../config/index.js';

const transporter = nodemailer.createTransport({
  host: config.email.host,
  port: config.email.port,
  secure: false,
  auth: {
    user: config.email.user,
    pass: config.email.password,
  },
});

export const sendVerificationEmail = async (email: string, token: string): Promise<void> => {
  const verificationUrl = `${config.baseUrl}api/auth/verify-email/${token}`;
  
  await transporter.sendMail({
    from: config.email.from,
    to: email,
    subject: 'Verify Your Email',
    html: `
      <h1>Email Verification</h1>
      <p>Click the link below to verify your email:</p>
      <a href="${verificationUrl}">${verificationUrl}</a>
      <p>This link expires in 24 hours.</p>
    `,
  });
};

export const sendPasswordResetEmail = async (email: string, token: string): Promise<void> => {
  const resetUrl = `${config.baseUrl}api/auth/reset-password/${token}`;
  
  await transporter.sendMail({
    from: config.email.from,
    to: email,
    subject: 'Password Reset',
    html: `
      <h1>Password Reset</h1>
      <p>Click the link below to reset your password:</p>
      <a href="${resetUrl}">${resetUrl}</a>
      <p>This link expires in 1 hour.</p>
    `,
  });
};

export const sendInviteEmail = async (email: string, token: string): Promise<void> => {
  const inviteUrl = `${config.baseUrl}api/v1/invites/accept?token=${token}`;
  
  await transporter.sendMail({
    from: config.email.from,
    to: email,
    subject: 'Invitation to Join the Admin Team',
    html: `
      <h1>You have been invited!</h1>
      <p>You have been invited to register as an administrator on the e-commerce dashboard.</p>
      <p>Click the link below to accept the invitation and set up your admin profile:</p>
      <a href="${inviteUrl}">${inviteUrl}</a>
      <p>This link expires in 24 hours.</p>
    `,
  });
};
