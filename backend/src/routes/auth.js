import { Router } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Authentication routes for Workspace Audit & Red-Team Simulator access.
 */
export function createAuthRouter({ config, logger, authMiddleware }) {
  const router = Router();

  router.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    const matched = config.demoUsers.find(
      (u) => u.username === username && u.password === password
    );

    if (!matched) {
      logger.log({
        level: 'WARN',
        event: 'auth_login_failed',
        severity: 'MEDIUM',
        ip: req.clientIp,
        route: '/api/auth/login',
        method: 'POST',
        status: 401,
        message: `Failed login attempt for username "${String(username || '').slice(0, 40)}"`,
      });
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = jwt.sign(
      { sub: matched.username, role: matched.role },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );

    logger.log({
      level: 'INFO',
      event: 'auth_login_success',
      severity: 'LOW',
      ip: req.clientIp,
      route: '/api/auth/login',
      method: 'POST',
      status: 200,
      message: `User "${matched.username}" signed into VaultDrop audit workspace`,
    });

    return res.json({
      token,
      user: { username: matched.username, role: matched.role },
      pod: config.podName,
    });
  });

  router.get('/me', authMiddleware.requireAuth, (req, res) => {
    res.json({
      user: { username: req.user.sub, role: req.user.role },
      pod: config.podName,
      node: config.nodeName,
    });
  });

  return router;
}
