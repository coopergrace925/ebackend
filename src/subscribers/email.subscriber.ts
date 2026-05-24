import { eventBus } from '../utils/eventBus.js';
import { sendVerificationEmail, sendPasswordResetEmail, sendInviteEmail } from '../utils/emailService.js';
import { logger } from '../config/logger.js';

// Listen for user signup events to send verification email
eventBus.on('auth.signup', async (data: { email: string; token: string }) => {
  try {
    await sendVerificationEmail(data.email, data.token);
    logger.info(`Verification email sent to ${data.email}`);
  } catch (error: any) {
    logger.error(`Failed to send verification email to ${data.email}: ${error.message}`);
  }
});

// Listen for password reset events
eventBus.on('auth.passwordReset', async (data: { email: string; token: string }) => {
  try {
    await sendPasswordResetEmail(data.email, data.token);
    logger.info(`Password reset email sent to ${data.email}`);
  } catch (error: any) {
    logger.error(`Failed to send password reset email to ${data.email}: ${error.message}`);
  }
});

// Listen for admin invite events
eventBus.on('invite.created', async (data: { email: string; token: string }) => {
  try {
    await sendInviteEmail(data.email, data.token);
    logger.info(`Invitation email sent to ${data.email}`);
  } catch (error: any) {
    logger.error(`Failed to send invitation email to ${data.email}: ${error.message}`);
  }
});
