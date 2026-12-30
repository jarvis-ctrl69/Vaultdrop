const MAX_RECENT_EVENTS = 200;

/**
 * Create a structured single-line JSON SIEM logger for Promtail/Loki ingestion.
 */
export function createSiemLogger({ podName, nodeName, metrics, silent = false }) {
  const recentEvents = [];

  function log({
    level = 'INFO',
    event,
    severity = 'LOW',
    ip = 'unknown',
    dropId = null,
    route = '-',
    method = '-',
    status = 200,
    message,
    meta = undefined,
  }) {
    const entry = {
      timestamp: new Date().toISOString(),
      app: 'vaultdrop-api',
      level,
      event,
      severity,
      ip,
      drop_id: dropId,
      route,
      method,
      status,
      pod: podName,
      node: nodeName,
      message,
      ...(meta ? { meta } : {}),
    };

    recentEvents.unshift(entry);
    if (recentEvents.length > MAX_RECENT_EVENTS) {
      recentEvents.length = MAX_RECENT_EVENTS;
    }

    if (metrics?.securityEventsTotal && event) {
      metrics.securityEventsTotal.inc({
        event,
        severity,
        pod: podName,
      });
    }

    if (!silent) {
      process.stdout.write(`${JSON.stringify(entry)}\n`);
    }

    return entry;
  }

  function getRecentEvents(limit = 50) {
    return recentEvents.slice(0, limit);
  }

  return { log, getRecentEvents };
}
