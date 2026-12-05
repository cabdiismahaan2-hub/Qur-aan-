import crypto from 'crypto';
import { Router } from 'express';
import { env } from '../config/env.ts';
import { store } from '../db/store.ts';
import { requireAdmin, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { adminClaimLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validate.ts';
import { hashPassword, signSessionToken } from '../services/authService.ts';
import {
  adminClaimSchema,
  adminEditionSchema,
  adminPatchEditionSchema,
  adminPatchReciterSchema,
  adminReciterSchema,
  adminUpdateUserSchema,
} from '../../shared/validation.ts';

const router = Router();
const MIN_ADMIN_PASSCODE_LENGTH = 12;

function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const providedDigest = crypto.createHash('sha256').update(provided).digest();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

router.get('/status', async (_req, res, next) => {
  try {
    const adminClaimed = await store.hasAdmin();
    res.json({
      adminClaimed,
      passcodeRequired: true,
      passcodeConfigured: env.adminPasscode.length >= MIN_ADMIN_PASSCODE_LENGTH,
    });
  } catch (err) {
    next(err);
  }
});

// One-time atomic bootstrap route to claim the initial administrator account
router.post('/claim', adminClaimLimiter, validateBody(adminClaimSchema), async (req, res, next) => {
  try {
    if (await store.hasAdmin()) {
      await store
        .logSecurityEvent({
          eventType: 'ADMIN_CLAIM_AFTER_LOCK',
          ipAddress: req.ip ?? null,
          details: 'Rejected attempt to claim admin after initial setup completed',
        })
        .catch(() => {});
      res.status(403).json({ error: 'Administrator account has already been claimed.' });
      return;
    }

    if (!env.adminPasscode || env.adminPasscode.length < MIN_ADMIN_PASSCODE_LENGTH) {
      await store
        .logSecurityEvent({
          eventType: 'ADMIN_CLAIM_NO_SERVER_PASSCODE',
          ipAddress: req.ip ?? null,
          details: 'Rejected admin claim because ADMIN_PASSCODE is missing or too short',
        })
        .catch(() => {});
      res.status(503).json({
        error: 'Administrator setup passcode is not configured on the server (minimum 12 characters required).',
      });
      return;
    }

    if (!timingSafeSecretEquals(req.body.passcode, env.adminPasscode)) {
      await store
        .logSecurityEvent({
          eventType: 'ADMIN_CLAIM_INVALID_PASSCODE',
          ipAddress: req.ip ?? null,
          details: 'Rejected admin claim with invalid passcode',
        })
        .catch(() => {});
      res.status(403).json({ error: 'Invalid administrator setup passcode.' });
      return;
    }

    const result = await store.claimInitialAdmin({
      email: req.body.email,
      name: req.body.name,
      passwordHash: hashPassword(req.body.password),
      ipAddress: req.ip ?? null,
    });

    if (result.status === 'already_claimed') {
      res.status(403).json({ error: 'Administrator account has already been claimed.' });
      return;
    }
    if (result.status === 'email_exists') {
      res.status(409).json({ error: 'Email is already registered.' });
      return;
    }

    const token = signSessionToken(result.user);
    res.status(201).json({ user: store.toPublicUser(result.user), token });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth, requireAdmin);

router.get('/stats', async (_req, res, next) => {
  try {
    const stats = await store.getAdminStats();
    res.json({ stats });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 100) || 100));
    const offset = Math.max(0, Number(req.query.offset || 0) || 0);
    const users = await store.listUsers(limit, offset);
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', validateBody(adminUpdateUserSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const targetId = String(req.params.id);
    if (targetId === req.authUser!.id && (req.body.role === 'USER' || req.body.isActive === false)) {
      res.status(400).json({ error: 'Administrators cannot demote or deactivate their own active account.' });
      return;
    }
    const updated = await store.updateUser(targetId, req.body);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await store
      .logSecurityEvent({
        eventType: 'ADMIN_USER_UPDATED',
        actorUserId: req.authUser!.id,
        ipAddress: req.ip ?? null,
        details: `Updated user ${targetId}`,
      })
      .catch(() => {});
    res.json({ user: store.toPublicUser(updated) });
  } catch (err) {
    next(err);
  }
});

router.get('/translations', async (_req, res, next) => {
  try {
    const editions = await store.listTranslationEditions();
    res.json({ editions });
  } catch (err) {
    next(err);
  }
});

router.post('/translations', validateBody(adminEditionSchema), async (req, res, next) => {
  try {
    const edition = await store.upsertTranslationEdition({
      ...req.body,
      isActive: req.body.isActive ?? true,
    });
    res.status(201).json({ edition });
  } catch (err) {
    next(err);
  }
});

router.patch('/translations/:id', validateBody(adminPatchEditionSchema), async (req, res, next) => {
  try {
    const updated = await store.patchTranslationEdition(String(req.params.id), req.body);
    if (!updated) {
      res.status(404).json({ error: 'Translation edition not found.' });
      return;
    }
    res.json({ edition: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/tafsir', async (_req, res, next) => {
  try {
    const editions = await store.listTafsirEditions();
    res.json({ editions });
  } catch (err) {
    next(err);
  }
});

router.post('/tafsir', validateBody(adminEditionSchema), async (req, res, next) => {
  try {
    const edition = await store.upsertTafsirEdition({
      ...req.body,
      isActive: req.body.isActive ?? true,
    });
    res.status(201).json({ edition });
  } catch (err) {
    next(err);
  }
});

router.patch('/tafsir/:id', validateBody(adminPatchEditionSchema), async (req, res, next) => {
  try {
    const updated = await store.patchTafsirEdition(String(req.params.id), req.body);
    if (!updated) {
      res.status(404).json({ error: 'Tafsir edition not found.' });
      return;
    }
    res.json({ edition: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/reciters', async (_req, res, next) => {
  try {
    const reciters = await store.listReciters();
    res.json({ reciters });
  } catch (err) {
    next(err);
  }
});

router.post('/reciters', validateBody(adminReciterSchema), async (req, res, next) => {
  try {
    const reciter = await store.upsertReciter({
      ...req.body,
      surahAudioBaseUrl: req.body.surahAudioBaseUrl ?? null,
      isActive: req.body.isActive ?? true,
    });
    res.status(201).json({ reciter });
  } catch (err) {
    next(err);
  }
});

router.patch('/reciters/:id', validateBody(adminPatchReciterSchema), async (req, res, next) => {
  try {
    const updated = await store.patchReciter(String(req.params.id), req.body);
    if (!updated) {
      res.status(404).json({ error: 'Reciter not found.' });
      return;
    }
    res.json({ reciter: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/errors', async (_req, res, next) => {
  try {
    const errors = await store.listErrorLogs();
    res.json({ errors });
  } catch (err) {
    next(err);
  }
});

router.get('/security-events', async (_req, res, next) => {
  try {
    const events = await store.listSecurityEvents();
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

export default router;
