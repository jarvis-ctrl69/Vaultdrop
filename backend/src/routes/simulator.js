import { Router } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Red-Team Attack Simulator endpoints to generate authentic SIEM logs and Prometheus spikes.
 */
export function createSimulatorRouter({ dropService, config, logger, authMiddleware }) {
  const router = Router();

  router.use(authMiddleware.requireAuth);

  router.post('/:scenario', async (req, res) => {
    const { scenario } = req.params;

    if (scenario === 'pin_bruteforce') {
      const attackerIp = '198.51.100.77';
      const created = await dropService.createDrop({
        secret: 'DB_PASS=simulated_secret_for_redteam_demo',
        pin: '9427',
        ttlSeconds: 300,
        maxViews: 1,
        label: '[SIM] Brute-Force Target',
        owner: req.user.sub,
        ip: req.clientIp,
      });

      const dropId = created.data.id;
      const attempts = [];
      for (let i = 0; i < config.maxWrongPins; i += 1) {
        const guess = String(1000 + i);
        const result = await dropService.unlockDrop({
          id: dropId,
          pin: guess,
          ip: attackerIp,
        });
        attempts.push({ guess, status: result.status, burned: Boolean(result.burned) });
      }

      return res.json({
        scenario,
        dropId,
        attackerIp,
        attempts,
        summary: `Simulated ${attempts.length} wrong PIN attempts; secret auto-burned.`,
        pod: config.podName,
      });
    }

    if (scenario === 'link_scan') {
      const scannerIp = '203.0.113.42';
      const probes = ['aaaa11', 'bbbb22', 'env001', 'prod99', 'secret', 'admin1'];
      for (const probeId of probes) {
        await dropService.getDropMeta({ id: probeId, ip: scannerIp });
      }

      return res.json({
        scenario,
        attackerIp: scannerIp,
        probesCount: probes.length,
        summary: `Simulated ${probes.length} 404 enumeration probes from ${scannerIp}.`,
        pod: config.podName,
      });
    }

    if (scenario === 'jwt_tamper') {
      const attackerIp = '192.0.2.99';
      const forgedTokens = [
        'eyJhbGciOiJub25lIn0.eyJzdWIiOiJhZG1pbiJ9.',
        'tampered.jwt.signature_invalid',
        'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic3VwZXJhZG1pbiJ9.forged',
      ];

      let rejected = 0;
      for (const token of forgedTokens) {
        try {
          jwt.verify(token, config.jwtSecret);
        } catch (err) {
          rejected += 1;
          logger.log({
            level: 'WARN',
            event: 'jwt_tampered',
            severity: 'HIGH',
            ip: attackerIp,
            route: '/api/audit/drops',
            method: 'GET',
            status: 401,
            message: `[SIM] Rejected forged JWT (${err.message})`,
          });
        }
      }

      return res.json({
        scenario,
        attackerIp,
        rejectedCount: rejected,
        summary: `Simulated ${rejected} tampered JWT rejections (severity=HIGH).`,
        pod: config.podName,
      });
    }

    if (scenario === 'normal_traffic') {
      const clientIp = '10.24.8.15';
      const created = await dropService.createDrop({
        secret: 'API_TOKEN=vd_live_sample_99182',
        pin: '2580',
        ttlSeconds: 300,
        maxViews: 1,
        label: '[SIM] Normal Teammate Share',
        owner: req.user.sub,
        ip: clientIp,
      });

      const unlocked = await dropService.unlockDrop({
        id: created.data.id,
        pin: '2580',
        ip: clientIp,
      });

      return res.json({
        scenario,
        dropId: created.data.id,
        clientIp,
        burnedNow: unlocked.data?.burnedNow ?? false,
        summary: 'Simulated valid secret creation, PIN unlock, and clean 1-view burn.',
        pod: config.podName,
      });
    }

    return res.status(400).json({
      error: `Unknown simulation scenario "${scenario}".`,
      supported: ['pin_bruteforce', 'link_scan', 'jwt_tamper', 'normal_traffic'],
    });
  });

  return router;
}
