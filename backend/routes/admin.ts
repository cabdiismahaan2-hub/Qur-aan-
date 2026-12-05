import crypto from 'crypto';
import { Router } from 'express';
import { env } from '../config/env.ts';
import { quranCorpus } from '../db/quranCorpus.ts';
import { store } from '../db/store.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { hashPassword, signSessionToken } from '../services/authService.ts';
import {
  adminClaimSchema,
  adminEditionSchema,
  adminReciterSchema,
  adminUpdateUserSchema,
} from '../../shared/validation.ts';

const router = Router();

router.get('/status', (_req, res) => {
  res.json({
    adminClaimed: store.hasAdmin(),
    passcodeRequired: Boolean(env.adminPasscode),
  });
});

// One-time atomic bootstrap route to claim the initial administrator account
router.post('/claim', validateBody(adminClaimSchema), (req, res) => {
  if (store.hasAdmin()) {
    res.status(403).json({ error: 'Administrator account has already been claimed.' });
    return;
  }
  if (env.adminPasscode) {
    const provided = Buffer.from(req.body.passcode || '');
    const expected = Buffer.from(env.adminPasscode);
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      res.status(403).json({ error: 'Invalid administrator setup passcode.' });
      return;
    }
  }
  if (store.findUserByEmail(req.body.email)) {
    res.status(409).json({ error: 'Email is already registered.' });
    return;
  }
  const adminUser = store.createUser({
    email: req.body.email,
    name: req.body.name,
    passwordHash: hashPassword(req.body.password),
    role: 'ADMIN',
  });
  const token = signSessionToken(adminUser);
  res.status(201).json({ user: store.toPublicUser(adminUser), token });
});

router.use(requireAuth, requireAdmin);

router.get('/stats', (_req, res) => {
  res.json({ stats: store.getAdminStats() });
});

router.get('/users', (_req, res) => {
  res.json({ users: store.listUsers() });
});

router.patch('/users/:id', validateBody(adminUpdateUserSchema), (req, res) => {
  const updated = store.updateUser(String(req.params.id), req.body);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: store.toPublicUser(updated) });
});

router.get('/translations', (_req, res) => {
  res.json({ editions: quranCorpus.translationEditions });
});

router.post('/translations', validateBody(adminEditionSchema), (req, res) => {
  const edition = store.addOrUpdateTranslationEdition({
    ...req.body,
    isActive: req.body.isActive ?? true,
  });
  res.status(201).json({ edition });
});

router.patch('/translations/:id', (req, res) => {
  const existing = quranCorpus.translationEditions.find((t) => t.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Translation edition not found.' });
    return;
  }
  const updated = store.addOrUpdateTranslationEdition({
    ...existing,
    ...(typeof req.body.isActive === 'boolean' ? { isActive: req.body.isActive } : {}),
    ...(typeof req.body.name === 'string' && req.body.name.trim() ? { name: req.body.name.trim() } : {}),
  });
  res.json({ edition: updated });
});

router.get('/tafsir', (_req, res) => {
  res.json({ editions: quranCorpus.tafsirEditions });
});

router.post('/tafsir', validateBody(adminEditionSchema), (req, res) => {
  const edition = store.addOrUpdateTafsirEdition({
    ...req.body,
    isActive: req.body.isActive ?? true,
  });
  res.status(201).json({ edition });
});

router.patch('/tafsir/:id', (req, res) => {
  const existing = quranCorpus.tafsirEditions.find((t) => t.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Tafsir edition not found.' });
    return;
  }
  const updated = store.addOrUpdateTafsirEdition({
    ...existing,
    ...(typeof req.body.isActive === 'boolean' ? { isActive: req.body.isActive } : {}),
    ...(typeof req.body.name === 'string' && req.body.name.trim() ? { name: req.body.name.trim() } : {}),
  });
  res.json({ edition: updated });
});

router.get('/reciters', (_req, res) => {
  res.json({ reciters: quranCorpus.reciters });
});

router.post('/reciters', validateBody(adminReciterSchema), (req, res) => {
  const reciter = store.addOrUpdateReciter({
    ...req.body,
    surahAudioBaseUrl: req.body.surahAudioBaseUrl ?? null,
    isActive: req.body.isActive ?? true,
  });
  res.status(201).json({ reciter });
});

router.patch('/reciters/:id', (req, res) => {
  const existing = quranCorpus.reciters.find((r) => r.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Reciter not found.' });
    return;
  }
  const updated = store.addOrUpdateReciter({
    ...existing,
    ...(typeof req.body.isActive === 'boolean' ? { isActive: req.body.isActive } : {}),
    ...(typeof req.body.bitrate === 'number' ? { bitrate: req.body.bitrate } : {}),
  });
  res.json({ reciter: updated });
});

router.get('/errors', (_req, res) => {
  res.json({ errors: store.listErrorLogs() });
});

export default router;
