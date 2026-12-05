import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import {
  hashPassword,
  revokeSessionToken,
  signSessionToken,
  verifyPassword,
} from '../services/authService.ts';
import {
  changePasswordSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/profile', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

router.patch('/profile', validateBody(updateProfileSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const updated = await store.updateUser(req.authUser!.id, { name: req.body.name });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: store.toPublicUser(updated) });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', validateBody(changePasswordSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await store.findUserById(req.authUser!.id);
    if (!user || !verifyPassword(req.body.currentPassword, user.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const updated = await store.updateUser(user.id, {
      passwordHash: hashPassword(req.body.newPassword),
      incrementTokenVersion: true,
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (req.authToken) {
      await revokeSessionToken(req.authToken);
    }

    await store
      .logSecurityEvent({
        eventType: 'PASSWORD_CHANGED',
        actorUserId: user.id,
        ipAddress: req.ip ?? null,
        details: 'User changed password; prior sessions invalidated',
      })
      .catch(() => {});

    const freshToken = signSessionToken(updated);
    res.json({
      message: 'Password updated successfully. All previous sessions have been signed out.',
      token: freshToken,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/preferences', async (req: AuthenticatedRequest, res, next) => {
  try {
    const preferences = await store.getOrCreatePreferences(req.authUser!.id);
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
});

router.patch('/preferences', validateBody(updatePreferencesSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const preferences = await store.updatePreferences(req.authUser!.id, req.body);
    res.json({ preferences });
  } catch (err) {
    next(err);
  }
});

export default router;
