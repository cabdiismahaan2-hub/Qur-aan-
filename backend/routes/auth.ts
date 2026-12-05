import { Router } from 'express';
import { env } from '../config/env.ts';
import { store } from '../db/store.ts';
import {
  generatePasswordResetToken,
  hashPassword,
  hashResetToken,
  revokeSessionToken,
  signSessionToken,
  verifyPassword,
} from '../services/authService.ts';
import { isEmailConfigured, sendPasswordResetEmail } from '../services/emailService.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimiter.ts';
import {
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  registerSchema,
} from '../../shared/validation.ts';

const router = Router();
router.use(authLimiter);

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const { email, name, password } = req.body;
    const existing = await store.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const user = await store.createUser({
      email,
      name,
      passwordHash: hashPassword(password),
      role: 'USER',
    });
    const token = signSessionToken(user);
    res.status(201).json({ user: store.toPublicUser(user), token });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await store.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      await store
        .logSecurityEvent({
          eventType: 'LOGIN_FAILED',
          actorUserId: user?.id ?? null,
          ipAddress: req.ip ?? null,
          details: 'Invalid email or password attempt',
        })
        .catch(() => {});
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This account is currently deactivated.' });
      return;
    }
    const token = signSessionToken(user);
    res.json({ user: store.toPublicUser(user), token });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    if (req.authToken) {
      await revokeSessionToken(req.authToken);
    }
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/password-reset/request',
  passwordResetLimiter,
  validateBody(passwordResetRequestSchema),
  async (req, res, next) => {
    try {
      // Never claim email was sent in production when SMTP is unconfigured
      if (env.isProduction && !isEmailConfigured()) {
        res.status(503).json({
          error: 'Password reset email delivery is not configured on this server.',
        });
        return;
      }

      const { email } = req.body;
      const user = await store.findUserByEmail(email);
      const genericMessage =
        'If an account exists for that email address, password reset instructions have been sent.';

      if (!user || !user.isActive) {
        res.json({ message: genericMessage });
        return;
      }

      const resetToken = await generatePasswordResetToken(user.id);

      if (isEmailConfigured()) {
        try {
          await sendPasswordResetEmail({
            toEmail: user.email,
            recipientName: user.name,
            resetToken,
          });
        } catch (emailErr) {
          await store
            .logSecurityEvent({
              eventType: 'PASSWORD_RESET_EMAIL_FAILED',
              actorUserId: user.id,
              ipAddress: req.ip ?? null,
              details: 'SMTP delivery failed during password reset request',
            })
            .catch(() => {});
          console.error('[Email Error] Password reset email failed:', emailErr instanceof Error ? emailErr.message : 'SMTP error');
          res.status(502).json({
            error: 'Unable to send password reset email right now. Please try again later.',
          });
          return;
        }
        res.json({
          message: genericMessage,
          ...(env.isProduction ? {} : { resetToken }),
        });
        return;
      }

      // Development/Test mode only when SMTP is not configured
      res.json({
        message: 'Password reset token generated for local development.',
        resetToken: env.isProduction ? undefined : resetToken,
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/password-reset/confirm',
  passwordResetLimiter,
  validateBody(passwordResetConfirmSchema),
  async (req, res, next) => {
    try {
      const { token, newPassword } = req.body;
      const result = await store.consumeResetTokenAndUpdatePassword(
        hashResetToken(token),
        hashPassword(newPassword),
      );
      if (!result) {
        res.status(400).json({ error: 'Invalid or expired password reset token.' });
        return;
      }
      res.json({ message: 'Password updated successfully. You may now sign in.' });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

export default router;
