import { Router } from 'express';
import { computePrayerTimes, getHijriDate } from '../services/prayerService.ts';
import { store } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { prayerSettingsSchema } from '../../shared/validation.ts';

const router = Router();

router.get('/', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const userSetting = req.authUser ? await store.getOrCreatePrayerSettings(req.authUser.id) : null;

    const latitude = req.query.lat !== undefined ? Number(req.query.lat) : (userSetting?.latitude ?? 21.4225);
    const longitude = req.query.lng !== undefined ? Number(req.query.lng) : (userSetting?.longitude ?? 39.8262);
    const city = req.query.city ? String(req.query.city).slice(0, 80) : (userSetting?.city ?? 'Mecca');
    const country = req.query.country ? String(req.query.country).slice(0, 80) : (userSetting?.country ?? 'Saudi Arabia');
    const calculationMethod = req.query.method
      ? String(req.query.method)
      : (userSetting?.calculationMethod ?? 'UmmAlQura');
    const madhab = req.query.madhab === 'Hanafi' ? 'Hanafi' : (userSetting?.madhab ?? 'Shafi');
    const rawAdj =
      req.query.hijriAdjustment !== undefined
        ? Number(req.query.hijriAdjustment)
        : (userSetting?.hijriAdjustment ?? 0);
    const hijriAdjustment = Number.isFinite(rawAdj) ? Math.min(2, Math.max(-2, Math.trunc(rawAdj))) : 0;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
      return;
    }

    const result = computePrayerTimes({
      latitude,
      longitude,
      city,
      country,
      calculationMethod,
      madhab,
      hijriAdjustment,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/hijri', (req, res) => {
  const raw = Number(req.query.adjustment ?? 0);
  if (!Number.isFinite(raw)) {
    res.status(400).json({ error: 'Invalid hijri adjustment value.' });
    return;
  }
  const adjustment = Math.min(2, Math.max(-2, Math.trunc(raw)));
  res.json({ hijri: getHijriDate(adjustment) });
});

router.get('/settings', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const settings = await store.getOrCreatePrayerSettings(req.authUser!.id);
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', requireAuth, validateBody(prayerSettingsSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const settings = await store.updatePrayerSettings(req.authUser!.id, req.body);
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

export default router;
