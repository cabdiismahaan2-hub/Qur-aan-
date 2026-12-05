import { Router } from 'express';
import { store } from '../db/store.ts';
import {
  generatePasswordResetToken,
  hashPassword,
  hashResetToken,
  revokeSessionToken,
  signSessionToken,
  verifyPassword,
} from '../services/authService.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { authLimiter } from '../middleware/rateLimiter.ts';
import {
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  registerSchema,
} from '../../shared/validation.ts';

const router = Router();
router.use(authLimiter);

router.post('/register', validateBody(registerSchema), (req, res) => {
  const { email, name, password } = req.body;
  if (store.findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const user = store.createUser({
    email,
    name,
    passwordHash: hashPassword(password),
    role: 'USER',
  });
  const token = signSessionToken(user);
  res.status(201).json({ user: store.toPublicUser(user), token });
});

router.post('/login', validateBody(loginSchema), (req, res) => {
  const { email, password } = req.body;
  const user = store.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.isActive) {
    res.status(403).json({ error: 'This account is currently deactivated.' });
    return;
  }
  const token = signSessionToken(user);
  res.json({ user: store.toPublicUser(user), token });
});

router.post('/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authToken) {
    revokeSessionToken(req.authToken);
  }
  res.json({ message: 'Logged out successfully.' });
});

router.post('/password-reset/request', validateBody(passwordResetRequestSchema), (req, res) => {
  const { email } = req.body;
  const user = store.findUserByEmail(email);
  if (!user) {
    // Avoid user enumeration while confirming workflow
    res.json({
      message: 'If an account exists for that email, a reset token has been generated.',
    });
    return;
  }
  const resetToken = generatePasswordResetToken(user.id);
  res.json({
    message: 'Password reset token issued. Use it within 30 minutes.',
    resetToken: process.env.NODE_ENV !== 'production' ? resetToken : undefined,
  });
});

router.post('/password-reset/confirm', validateBody(passwordResetConfirmSchema), (req, res) => {
  const { token, newPassword } = req.body;
  const userId = store.consumeResetToken(hashResetToken(token));
  if (!userId) {
    res.status(400).json({ error: 'Invalid or expired password reset token.' });
    return;
  }
  store.updateUser(userId, { passwordHash: hashPassword(newPassword) });
  res.json({ message: 'Password updated successfully. You may now sign in.' });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

export default router;
