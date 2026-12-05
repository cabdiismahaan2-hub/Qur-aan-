import { Router } from 'express';
import { computeQiblaDirection } from '../services/prayerService.ts';

const router = Router();

router.get('/', (req, res) => {
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : 21.4225;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : 39.8262;
  if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Invalid coordinates for Qibla calculation.' });
    return;
  }
  res.json(computeQiblaDirection(lat, lng));
});

export default router;
