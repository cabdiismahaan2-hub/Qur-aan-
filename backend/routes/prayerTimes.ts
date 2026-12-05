import { Router } from 'express';
import { computePrayerTimes, getHijriDate } from '../services/prayerService.ts';
import { store } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { prayerSettingsSchema } from '../../shared/validation.ts';

const router = Router();

router.get('/', optionalAuth, (req: AuthenticatedRequest, res) => {
  const userSetting = req.authUser ? store.getOrCreatePrayerSettings(req.authUser.id) : null;

  const latitude = req.query.lat !== undefined ? Number(req.query.lat) : (userSetting?.latitude ?? 21.4225);
  const longitude = req.query.lng !== undefined ? Number(req.query.lng) : (userSetting?.longitude ?? 39.8262);
  const city = req.query.city ? String(req.query.city) : (userSetting?.city ?? 'Mecca');
  const country = req.query.country ? String(req.query.country) : (userSetting?.country ?? 'Saudi Arabia');
  const calculationMethod = req.query.method
    ? String(req.query.method)
    : (userSetting?.calculationMethod ?? 'UmmAlQura');
  const madhab = req.query.madhab === 'Hanafi' ? 'Hanafi' : (userSetting?.madhab ?? 'Shafi');
  const hijriAdjustment =
    req.query.hijriAdjustment !== undefined
      ? Number(req.query.hijriAdjustment)
      : (userSetting?.hijriAdjustment ?? 0);

  if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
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
});

router.get('/hijri', (req, res) => {
  const adjustment = Math.min(2, Math.max(-2, Number(req.query.adjustment || 0)));
  res.json({ hijri: getHijriDate(adjustment) });
});

router.get('/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const settings = store.getOrCreatePrayerSettings(req.authUser!.id);
  res.json({ settings });
});

router.put('/settings', requireAuth, validateBody(prayerSettingsSchema), (req: AuthenticatedRequest, res) => {
  const settings = store.updatePrayerSettings(req.authUser!.id, req.body);
  res.json({ settings });
});

export default router;
