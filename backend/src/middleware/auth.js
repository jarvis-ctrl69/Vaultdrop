import jwt from 'jsonwebtoken';

/**
 * Require a valid Bearer JWT and log tampered/invalid token attempts to SIEM.
 */
export function createAuthMiddleware({ config, logger }) {
  function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    if (!token) {
      logger.log({
        level: 'WARN',
        event: 'auth_missing_token',
        severity: 'MEDIUM',
        ip: req.clientIp,
        route: req.originalUrl || req.path,
        method: req.method,
        status: 401,
        message: 'Unauthorized access attempt without Bearer token',
      });
      return res.status(401).json({ error: 'Authentication required.' });
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      req.user = decoded;
      return next();
    } catch (err) {
      logger.log({
        level: 'WARN',
        event: 'jwt_tampered',
        severity: 'HIGH',
        ip: req.clientIp,
        route: req.originalUrl || req.path,
        method: req.method,
        status: 401,
        message: `Rejected invalid or tampered JWT (${err.message})`,
      });
      return res.status(401).json({ error: 'Invalid or tampered JWT token.' });
    }
  }

  function optionalAuth(req, _res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (token) {
      try {
        req.user = jwt.verify(token, config.jwtSecret);
      } catch {
        req.user = null;
      }
    }
    next();
  }

  return { requireAuth, optionalAuth };
}
