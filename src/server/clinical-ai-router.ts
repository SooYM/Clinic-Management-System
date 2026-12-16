import { Router, type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { roles } from './security.js';
import { ClinicalAiService } from './clinical-ai-service.js';
import { aiSettingsInputSchema, clinicalAiCheckInputSchema } from '../shared/clinical-ai.js';

const route =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res)).catch(next);

export function clinicalAiRouter(service = new ClinicalAiService()) {
  const router = Router();
  const aiCheckLimit = rateLimit({
    windowMs: 60000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });

  router.get(
    '/admin/ai-settings',
    roles('ADMIN'),
    route(async (req, res) => {
      res.json(await service.getAdminSettings(req.context));
    }),
  );

  router.put(
    '/admin/ai-settings',
    roles('ADMIN'),
    route(async (req, res) => {
      const input = aiSettingsInputSchema.parse(req.body);
      res.json(await service.saveAdminSettings(req.context, input));
    }),
  );

  router.delete(
    '/admin/ai-settings',
    roles('ADMIN'),
    route(async (req, res) => {
      res.json(await service.clearAdminSettings(req.context));
    }),
  );

  router.get(
    '/clinical/ai-status',
    route(async (req, res) => {
      res.json(await service.getClinicalStatus(req.context));
    }),
  );

  router.post(
    '/clinical/ai-check',
    aiCheckLimit,
    roles('DOCTOR', 'ADMIN'),
    route(async (req, res) => {
      const input = clinicalAiCheckInputSchema.parse(req.body);
      res.json(await service.checkConsultation(req.context, input));
    }),
  );

  return router;
}
