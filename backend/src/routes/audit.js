import { Router } from 'express';

/**
 * Protected workspace audit endpoints for active/burned drops and recent SIEM events.
 */
export function createAuditRouter({ dropService, logger, config, authMiddleware }) {
  const router = Router();

  router.use(authMiddleware.requireAuth);

  router.get('/drops', async (_req, res) => {
    const drops = await dropService.listAuditDrops();
    const activeCount = drops.filter((d) => d.status === 'active').length;
    const burnedCount = drops.filter((d) => d.status === 'burned').length;

    res.json({
      drops,
      summary: {
        total: drops.length,
        active: activeCount,
        burned: burnedCount,
      },
      pod: config.podName,
      node: config.nodeName,
    });
  });

  router.get('/events', (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    res.json({
      events: logger.getRecentEvents(limit),
      pod: config.podName,
      node: config.nodeName,
    });
  });

  return router;
}
