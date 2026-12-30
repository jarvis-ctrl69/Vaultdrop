import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/services/store.js';
import { decryptSecret, encryptSecret, hashPin, verifyPin } from '../src/utils/crypto.js';

describe('VaultDrop Crypto Utilities', () => {
  it('encrypts and decrypts secrets with AES-256-GCM', () => {
    const key = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const plaintext = 'DB_URL=postgres://user:pass@db:5432/prod';
    const encrypted = encryptSecret(plaintext, key);

    assert.notEqual(encrypted.ciphertext, plaintext);
    assert.equal(decryptSecret(encrypted, key), plaintext);
  });

  it('hashes and verifies 4-digit PINs safely', () => {
    const { salt, hash } = hashPin('4829');
    assert.equal(verifyPin('4829', salt, hash), true);
    assert.equal(verifyPin('0000', salt, hash), false);
  });
});

describe('VaultDrop API Integration', () => {
  let server;
  let baseUrl;
  let store;
  let adminToken;

  before(async () => {
    store = createMemoryStore();
    const { app } = createApp({
      store,
      silentLogs: true,
      config: {
        podName: 'vaultdrop-api-test-pod',
        rateLimitMax: 200,
      },
    });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'VaultDrop@2026' }),
    });
    const loginBody = await loginRes.json();
    adminToken = loginBody.token;
    assert.ok(adminToken);
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await store.quit();
  });

  it('exposes /healthz, /readyz, and Prometheus /metrics', async () => {
    const healthRes = await fetch(`${baseUrl}/healthz`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.pod, 'vaultdrop-api-test-pod');
    assert.equal(healthRes.headers.get('x-served-by-pod'), 'vaultdrop-api-test-pod');

    const readyRes = await fetch(`${baseUrl}/readyz`);
    assert.equal(readyRes.status, 200);

    const metricsRes = await fetch(`${baseUrl}/metrics`);
    assert.equal(metricsRes.status, 200);
    const metricsText = await metricsRes.text();
    assert.match(metricsText, /vaultdrop_http_requests_total/);
    assert.match(metricsText, /vaultdrop_security_events_total/);
  });

  it('creates a 1-view drop, unlocks it with valid PIN, and burns it afterward', async () => {
    const createRes = await fetch(`${baseUrl}/api/drops`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: 'Prod .env',
        secret: 'API_KEY=super_secret_123',
        pin: '4829',
        ttlSeconds: 300,
        maxViews: 1,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.status, 'active');

    const metaRes = await fetch(`${baseUrl}/api/drops/${created.id}/meta`);
    assert.equal(metaRes.status, 200);
    const meta = await metaRes.json();
    assert.equal(meta.remainingViews, 1);

    const unlockRes = await fetch(`${baseUrl}/api/drops/${created.id}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '4829' }),
    });
    assert.equal(unlockRes.status, 200);
    const unlocked = await unlockRes.json();
    assert.equal(unlocked.secret, 'API_KEY=super_secret_123');
    assert.equal(unlocked.burnedNow, true);

    const secondTry = await fetch(`${baseUrl}/api/drops/${created.id}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '4829' }),
    });
    assert.equal(secondTry.status, 410);
  });

  it('auto-burns a secret after 3 failed PIN attempts', async () => {
    const createRes = await fetch(`${baseUrl}/api/drops`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: 'Brute Test',
        secret: 'JWT_SECRET=dont_leak_me',
        pin: '7319',
        ttlSeconds: 300,
        maxViews: 3,
      }),
    });
    const created = await createRes.json();

    for (let i = 1; i <= 2; i += 1) {
      const res = await fetch(`${baseUrl}/api/drops/${created.id}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '0000' }),
      });
      assert.equal(res.status, 401);
      const body = await res.json();
      assert.equal(body.burned, false);
      assert.equal(body.remainingAttempts, 3 - i);
    }

    const thirdAttempt = await fetch(`${baseUrl}/api/drops/${created.id}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '0000' }),
    });
    assert.equal(thirdAttempt.status, 423);
    const burnBody = await thirdAttempt.json();
    assert.equal(burnBody.burned, true);

    const validAfterBurn = await fetch(`${baseUrl}/api/drops/${created.id}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '7319' }),
    });
    assert.equal(validAfterBurn.status, 410);
  });

  it('rejects tampered JWTs and supports audit + Red-Team simulator endpoints', async () => {
    const badAudit = await fetch(`${baseUrl}/api/audit/drops`, {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(badAudit.status, 401);

    const simRes = await fetch(`${baseUrl}/api/simulate/pin_bruteforce`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(simRes.status, 200);
    const simBody = await simRes.json();
    assert.equal(simBody.attempts.length, 3);
    assert.equal(simBody.attempts[2].burned, true);

    const eventsRes = await fetch(`${baseUrl}/api/audit/events?limit=20`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(eventsRes.status, 200);
    const eventsBody = await eventsRes.json();
    assert.ok(eventsBody.events.some((e) => e.event === 'jwt_tampered'));
    assert.ok(eventsBody.events.some((e) => e.event === 'secret_auto_burned'));
  });
});
