import { Router } from 'express';
import { getMarketingDashboard } from '../controllers/marketingController';

const router = Router();

router.get('/dashboard', getMarketingDashboard);

export default router;
