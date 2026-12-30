/**
 * Redis-backed per-IP rate limiter that emits SIEM alerts when thresholds are exceeded.
 */
export function createRateLimiter({ store, config, logger }) {
  const bypassPaths = new Set(['/healthz', '/readyz', '/metrics']);

  return async function rateLimiter(req, res, next) {
    if (bypassPaths.has(req.path)) {
      return next();
    }

    const ip = req.clientIp || 'unknown';
    const key = `ratelimit:${ip}`;

    try {
      const count = await store.incrWithTtl(key, config.rateLimitWindowSec);
      const remaining = Math.max(0, config.rateLimitMax - count);

      res.setHeader('X-RateLimit-Limit', String(config.rateLimitMax));
      res.setHeader('X-RateLimit-Remaining', String(remaining));

      if (count > config.rateLimitMax) {
        logger.log({
          level: 'WARN',
          event: 'rate_limit_exceeded',
          severity: 'HIGH',
          ip,
          route: req.originalUrl || req.path,
          method: req.method,
          status: 429,
          message: `IP ${ip} exceeded ${config.rateLimitMax} req/${config.rateLimitWindowSec}s`,
          meta: { count, limit: config.rateLimitMax },
        });

        return res.status(429).json({
          error: 'Too many requests. Rate limit triggered by VaultDrop SIEM.',
          retryAfterSeconds: await store.ttl(key),
          pod: config.podName,
        });
      }

      return next();
    } catch {
      // Fail-open so transient Redis hiccups do not take down API availability
      return next();
    }
  };
}
