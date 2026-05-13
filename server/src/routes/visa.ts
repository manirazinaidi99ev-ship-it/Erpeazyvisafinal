import express from 'express';
import { getVisaClients } from '../controllers/visaController';

const router = express.Router();

router.get('/clients', getVisaClients);

export default router;
