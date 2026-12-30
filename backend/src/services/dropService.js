import {
  decryptSecret,
  encryptSecret,
  generateDropId,
  hashPin,
  verifyPin,
} from '../utils/crypto.js';

const DROP_PREFIX = 'drop:';

/**
 * Encapsulates encrypted secret drop lifecycle, PIN verification, auto-burn, and audit listing.
 */
export function createDropService({ store, config, logger, metrics }) {
  async function refreshActiveGauge() {
    if (!metrics?.activeSecretsGauge) return 0;
    const keys = await store.listKeys(DROP_PREFIX);
    let activeCount = 0;
    for (const key of keys) {
      const record = await store.getJson(key);
      if (record?.status === 'active') {
        activeCount += 1;
      }
    }
    metrics.activeSecretsGauge.set(activeCount);
    return activeCount;
  }

  function toPublicMeta(record, ttlRemainingSeconds) {
    return {
      id: record.id,
      label: record.label,
      status: record.status,
      remainingViews: record.remainingViews,
      maxViews: record.maxViews,
      wrongAttempts: record.wrongAttempts,
      maxWrongAttempts: config.maxWrongPins,
      burnedReason: record.burnedReason || null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      ttlRemainingSeconds: Math.max(0, ttlRemainingSeconds),
      owner: record.owner,
      pod: config.podName,
    };
  }

  async function burnRecord(record, reason, ip, route) {
    const remainingTtl = await store.ttl(`${DROP_PREFIX}${record.id}`);
    const tombstoneTtl =
      remainingTtl > 0
        ? Math.min(remainingTtl, config.burnedAuditTtlSec)
        : config.burnedAuditTtlSec;

    const burned = {
      ...record,
      status: 'burned',
      remainingViews: 0,
      burnedReason: reason,
      burnedAt: new Date().toISOString(),
      encrypted: null,
      pinHash: null,
      pinSalt: null,
    };

    await store.setJson(`${DROP_PREFIX}${record.id}`, burned, tombstoneTtl);
    metrics?.secretsBurnedTotal?.inc({ reason, pod: config.podName });
    await refreshActiveGauge();

    const isSecurityBurn = reason === 'pin_bruteforce';
    logger.log({
      level: isSecurityBurn ? 'WARN' : 'INFO',
      event: isSecurityBurn ? 'secret_auto_burned' : 'secret_burned',
      severity: isSecurityBurn ? 'HIGH' : 'LOW',
      ip,
      dropId: record.id,
      route,
      method: 'POST',
      status: isSecurityBurn ? 423 : 200,
      message: `Secret drop ${record.id} burned (reason=${reason})`,
      meta: { reason },
    });

    return burned;
  }

  async function createDrop({ secret, pin, ttlSeconds = 900, maxViews = 1, label = '', owner = 'anonymous', ip }) {
    const cleanSecret = String(secret ?? '');
    if (!cleanSecret.trim()) {
      return { ok: false, status: 400, error: 'Secret content is required.' };
    }
    if (!/^\d{4}$/.test(String(pin ?? ''))) {
      return { ok: false, status: 400, error: 'PIN must be exactly 4 digits.' };
    }

    const ttl = Math.min(86400, Math.max(60, Number(ttlSeconds) || 900));
    const views = Math.min(10, Math.max(1, Number(maxViews) || 1));
    const id = generateDropId();
    const encrypted = encryptSecret(cleanSecret, config.encryptionKey);
    const { salt, hash } = hashPin(pin);
    const now = Date.now();

    const record = {
      id,
      label: String(label || '').trim().slice(0, 80) || 'Untitled Secret',
      owner,
      status: 'active',
      maxViews: views,
      remainingViews: views,
      wrongAttempts: 0,
      burnedReason: null,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttl * 1000).toISOString(),
      encrypted,
      pinSalt: salt,
      pinHash: hash,
    };

    await store.setJson(`${DROP_PREFIX}${id}`, record, ttl);
    await refreshActiveGauge();

    logger.log({
      level: 'INFO',
      event: 'secret_created',
      severity: 'LOW',
      ip,
      dropId: id,
      route: '/api/drops',
      method: 'POST',
      status: 201,
      message: `Encrypted secret drop ${id} created (ttl=${ttl}s, maxViews=${views})`,
      meta: { ttlSeconds: ttl, maxViews: views, owner },
    });

    return {
      ok: true,
      status: 201,
      data: toPublicMeta(record, ttl),
    };
  }

  async function getDropMeta({ id, ip }) {
    const key = `${DROP_PREFIX}${id}`;
    const record = await store.getJson(key);
    if (!record) {
      logger.log({
        level: 'WARN',
        event: 'suspicious_probe',
        severity: 'MEDIUM',
        ip,
        dropId: id,
        route: '/api/drops/:id/meta',
        method: 'GET',
        status: 404,
        message: `Probe for missing or expired drop ${id}`,
      });
      return {
        ok: false,
        status: 404,
        error: 'Secret drop not found or expired.',
        data: { id, status: 'expired', pod: config.podName },
      };
    }

    const ttlRemaining = await store.ttl(key);
    return {
      ok: true,
      status: 200,
      data: toPublicMeta(record, ttlRemaining),
    };
  }

  async function unlockDrop({ id, pin, ip }) {
    const key = `${DROP_PREFIX}${id}`;
    const record = await store.getJson(key);

    if (!record) {
      logger.log({
        level: 'WARN',
        event: 'suspicious_probe',
        severity: 'MEDIUM',
        ip,
        dropId: id,
        route: '/api/drops/:id/unlock',
        method: 'POST',
        status: 404,
        message: `Unlock attempt on missing or expired drop ${id}`,
      });
      return { ok: false, status: 404, error: 'Secret drop not found or expired.' };
    }

    if (record.status === 'burned' || !record.encrypted) {
      logger.log({
        level: 'WARN',
        event: 'burned_secret_probe',
        severity: 'MEDIUM',
        ip,
        dropId: id,
        route: '/api/drops/:id/unlock',
        method: 'POST',
        status: 410,
        message: `Probe on already-burned secret drop ${id}`,
      });
      return {
        ok: false,
        status: 410,
        error: 'This secret has already been burned and destroyed.',
        burnedReason: record.burnedReason,
      };
    }

    if (!verifyPin(String(pin ?? ''), record.pinSalt, record.pinHash)) {
      const nextWrong = record.wrongAttempts + 1;
      metrics?.pinFailuresTotal?.inc({ pod: config.podName });

      if (nextWrong >= config.maxWrongPins) {
        logger.log({
          level: 'WARN',
          event: 'pin_failed',
          severity: 'HIGH',
          ip,
          dropId: id,
          route: '/api/drops/:id/unlock',
          method: 'POST',
          status: 423,
          message: `Final wrong PIN attempt (${nextWrong}/${config.maxWrongPins}) on drop ${id}`,
          meta: { wrongAttempts: nextWrong },
        });
        await burnRecord(
          { ...record, wrongAttempts: nextWrong },
          'pin_bruteforce',
          ip,
          '/api/drops/:id/unlock'
        );
        return {
          ok: false,
          status: 423,
          error: 'Maximum PIN attempts exceeded. Secret permanently burned.',
          burned: true,
          wrongAttempts: nextWrong,
          remainingAttempts: 0,
        };
      }

      const remainingTtl = await store.ttl(key);
      await store.setJson(
        key,
        { ...record, wrongAttempts: nextWrong },
        remainingTtl > 0 ? remainingTtl : 60
      );

      logger.log({
        level: 'WARN',
        event: 'pin_failed',
        severity: 'MEDIUM',
        ip,
        dropId: id,
        route: '/api/drops/:id/unlock',
        method: 'POST',
        status: 401,
        message: `Invalid PIN attempt (${nextWrong}/${config.maxWrongPins}) on drop ${id}`,
        meta: { wrongAttempts: nextWrong },
      });

      return {
        ok: false,
        status: 401,
        error: `Invalid PIN. ${config.maxWrongPins - nextWrong} attempt(s) remaining before auto-burn.`,
        burned: false,
        wrongAttempts: nextWrong,
        remainingAttempts: config.maxWrongPins - nextWrong,
      };
    }

    const secretText = decryptSecret(record.encrypted, config.encryptionKey);
    const nextRemainingViews = record.remainingViews - 1;
    let burnedNow = false;

    if (nextRemainingViews <= 0) {
      await burnRecord(record, 'max_views_reached', ip, '/api/drops/:id/unlock');
      burnedNow = true;
    } else {
      const remainingTtl = await store.ttl(key);
      await store.setJson(
        key,
        { ...record, remainingViews: nextRemainingViews },
        remainingTtl > 0 ? remainingTtl : 60
      );
    }

    logger.log({
      level: 'INFO',
      event: 'secret_unlocked',
      severity: 'LOW',
      ip,
      dropId: id,
      route: '/api/drops/:id/unlock',
      method: 'POST',
      status: 200,
      message: `Secret drop ${id} unlocked (remainingViews=${nextRemainingViews}, burnedNow=${burnedNow})`,
      meta: { remainingViews: nextRemainingViews, burnedNow },
    });

    return {
      ok: true,
      status: 200,
      data: {
        id: record.id,
        label: record.label,
        secret: secretText,
        remainingViews: nextRemainingViews,
        burnedNow,
        pod: config.podName,
      },
    };
  }

  async function revokeDrop({ id, actor, ip }) {
    const key = `${DROP_PREFIX}${id}`;
    const record = await store.getJson(key);
    if (!record) {
      return { ok: false, status: 404, error: 'Secret drop not found or already expired.' };
    }
    if (record.status === 'burned') {
      return { ok: false, status: 410, error: 'Secret drop is already burned.' };
    }

    await burnRecord(record, `revoked_by_${actor}`, ip, '/api/drops/:id');
    return {
      ok: true,
      status: 200,
      data: { id, status: 'burned', pod: config.podName },
    };
  }

  async function listAuditDrops() {
    const keys = await store.listKeys(DROP_PREFIX);
    const items = [];
    for (const key of keys) {
      const record = await store.getJson(key);
      if (!record) continue;
      const ttlRemaining = await store.ttl(key);
      items.push(toPublicMeta(record, ttlRemaining));
    }
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return items;
  }

  return {
    createDrop,
    getDropMeta,
    unlockDrop,
    revokeDrop,
    listAuditDrops,
    refreshActiveGauge,
  };
}
