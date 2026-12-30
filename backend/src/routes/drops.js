import { Router } from 'express';

/**
 * Secret drop CRUD, metadata lookup, PIN unlock, and revocation routes.
 */
export function createDropsRouter({ dropService, authMiddleware }) {
  const router = Router();

  router.post('/', authMiddleware.optionalAuth, async (req, res) => {
    const { secret, pin, ttlSeconds, maxViews, label } = req.body || {};
    const owner = req.user?.sub || 'anonymous';
    const result = await dropService.createDrop({
      secret,
      pin,
      ttlSeconds,
      maxViews,
      label,
      owner,
      ip: req.clientIp,
    });

    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.status(result.status).json(result.data);
  });

  router.get('/:id/meta', async (req, res) => {
    const result = await dropService.getDropMeta({
      id: req.params.id,
      ip: req.clientIp,
    });
    if (!result.ok) {
      return res.status(result.status).json({
        error: result.error,
        ...result.data,
      });
    }
    return res.json(result.data);
  });

  router.post('/:id/unlock', async (req, res) => {
    const { pin } = req.body || {};
    const result = await dropService.unlockDrop({
      id: req.params.id,
      pin,
      ip: req.clientIp,
    });
    if (!result.ok) {
      return res.status(result.status).json({
        error: result.error,
        burned: result.burned ?? false,
        burnedReason: result.burnedReason ?? null,
        wrongAttempts: result.wrongAttempts,
        remainingAttempts: result.remainingAttempts,
      });
    }
    return res.json(result.data);
  });

  router.delete('/:id', authMiddleware.requireAuth, async (req, res) => {
    const result = await dropService.revokeDrop({
      id: req.params.id,
      actor: req.user.sub,
      ip: req.clientIp,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result.data);
  });

  return router;
}
