import type {
  AuditDropsResponse,
  AuditEventsResponse,
  CreateDropPayload,
  DropMeta,
  LoginResponse,
  SimulationResult,
  SimulationScenario,
  UnlockResponse,
} from '../types/vault';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function getHealth() {
  return request<{ status: string; pod: string; node: string }>('/healthz');
}

export function createDrop(payload: CreateDropPayload, token?: string) {
  return request<DropMeta>('/api/drops', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  });
}

export function getDropMeta(id: string) {
  return request<DropMeta>(`/api/drops/${encodeURIComponent(id)}/meta`);
}

export function unlockDrop(id: string, pin: string) {
  return request<UnlockResponse>(`/api/drops/${encodeURIComponent(id)}/unlock`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function revokeDrop(id: string, token: string) {
  return request<{ id: string; status: string; pod: string }>(
    `/api/drops/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}

export function login(username: string, password: string) {
  return request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function getAuditDrops(token: string) {
  return request<AuditDropsResponse>('/api/audit/drops', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getAuditEvents(token: string, limit = 30) {
  return request<AuditEventsResponse>(`/api/audit/events?limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function runSimulation(scenario: SimulationScenario, token: string) {
  return request<SimulationResult>(`/api/simulate/${scenario}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}