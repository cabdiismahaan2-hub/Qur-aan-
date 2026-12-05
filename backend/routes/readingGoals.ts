import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { logReadingGoalSchema, updateGoalSchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthenticatedRequest, res) => {
  const goal = store.getOrCreateGoal(req.authUser!.id);
  res.json({ goal });
});

router.put('/', validateBody(updateGoalSchema), (req: AuthenticatedRequest, res) => {
  const goal = store.updateGoalTarget(req.authUser!.id, req.body.dailyAyahTarget);
  res.json({ goal });
});

router.post('/log', validateBody(logReadingGoalSchema), (req: AuthenticatedRequest, res) => {
  const goal = store.logGoalProgress(req.authUser!.id, req.body.ayahsCompleted);
  res.json({ goal });
});

export default router;
