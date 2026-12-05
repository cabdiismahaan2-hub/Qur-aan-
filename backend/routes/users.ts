import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { hashPassword, verifyPassword } from '../services/authService.ts';
import { changePasswordSchema, updatePreferencesSchema, updateProfileSchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/profile', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

router.patch('/profile', validateBody(updateProfileSchema), (req: AuthenticatedRequest, res) => {
  const updated = store.updateUser(req.authUser!.id, { name: req.body.name });
  if (!updated) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: store.toPublicUser(updated) });
});

router.post('/change-password', validateBody(changePasswordSchema), (req: AuthenticatedRequest, res) => {
  const user = store.findUserById(req.authUser!.id);
  if (!user || !verifyPassword(req.body.currentPassword, user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  store.updateUser(user.id, { passwordHash: hashPassword(req.body.newPassword) });
  res.json({ message: 'Password updated successfully.' });
});

router.get('/preferences', (req: AuthenticatedRequest, res) => {
  const preferences = store.getOrCreatePreferences(req.authUser!.id);
  res.json({ preferences });
});

router.patch('/preferences', validateBody(updatePreferencesSchema), (req: AuthenticatedRequest, res) => {
  const preferences = store.updatePreferences(req.authUser!.id, req.body);
  res.json({ preferences });
});

export default router;
