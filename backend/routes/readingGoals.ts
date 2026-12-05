import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { logReadingGoalSchema, updateGoalSchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const goal = await store.getOrCreateGoal(req.authUser!.id);
    res.json({ goal });
  } catch (err) {
    next(err);
  }
});

router.put('/', validateBody(updateGoalSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const goal = await store.updateGoalTarget(req.authUser!.id, req.body.dailyAyahTarget);
    res.json({ goal });
  } catch (err) {
    next(err);
  }
});

router.post('/log', validateBody(logReadingGoalSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const goal = await store.logGoalProgress(req.authUser!.id, req.body.ayahsCompleted);
    res.json({ goal });
  } catch (err) {
    next(err);
  }
});

export default router;
