import os from 'node:os';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Load and normalize runtime configuration from environment variables.
 * Keeps defaults safe for local dev while allowing Kubernetes ConfigMap/Secret overrides.
 */
export function loadConfig(overrides = {}) {
  const demoUsers = [
    {
      username: process.env.DEMO_ADMIN_USER || 'admin',
      password: process.env.DEMO_ADMIN_PASS || 'VaultDrop@2026',
      role: 'admin',
    },
    {
      username: process.env.DEMO_ANALYST_USER || 'analyst',
      password: process.env.DEMO_ANALYST_PASS || 'SiemWatch@2026',
      role: 'analyst',
    },
  ];

  return {
    port: Number(process.env.PORT || 5000),
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    useMemoryStore: process.env.USE_MEMORY_STORE === 'true',
    encryptionKey:
      process.env.ENCRYPTION_KEY ||
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    jwtSecret: process.env.JWT_SECRET || 'vaultdrop_dev_jwt_secret_change_in_k8s',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '4h',
    maxWrongPins: Number(process.env.MAX_WRONG_PINS || 3),
    rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 60),
    rateLimitWindowSec: Number(process.env.RATE_LIMIT_WINDOW_SEC || 60),
    burnedAuditTtlSec: Number(process.env.BURNED_AUDIT_TTL_SEC || 3600),
    podName: process.env.POD_NAME || os.hostname(),
    nodeName: process.env.NODE_NAME || 'local-node',
    corsOrigin: process.env.CORS_ORIGIN || '*',
    demoUsers,
    ...overrides,
  };
}
