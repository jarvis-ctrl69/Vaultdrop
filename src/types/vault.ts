export type DropStatus = 'active' | 'burned' | 'expired';

export interface DropMeta {
  id: string;
  label: string;
  status: DropStatus;
  remainingViews: number;
  maxViews: number;
  wrongAttempts: number;
  maxWrongAttempts: number;
  burnedReason: string | null;
  createdAt: string;
  expiresAt: string;
  ttlRemainingSeconds: number;
  owner: string;
  pod: string;
}

export interface CreateDropPayload {
  label: string;
  secret: string;
  pin: string;
  ttlSeconds: number;
  maxViews: number;
}

export interface UnlockResponse {
  id: string;
  label: string;
  secret: string;
  remainingViews: number;
  burnedNow: boolean;
  pod: string;
}

export interface UserInfo {
  username: string;
  role: string;
}

export interface LoginResponse {
  token: string;
  user: UserInfo;
  pod: string;
}

export interface AuditDropsResponse {
  drops: DropMeta[];
  summary: {
    total: number;
    active: number;
    burned: number;
  };
  pod: string;
  node: string;
}

export interface SiemEvent {
  timestamp: string;
  level: string;
  event: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  ip: string;
  drop_id: string | null;
  route: string;
  method: string;
  status: number;
  pod: string;
  node: string;
  message: string;
}

export interface AuditEventsResponse {
  events: SiemEvent[];
  pod: string;
  node: string;
}

export type SimulationScenario =
  | 'pin_bruteforce'
  | 'link_scan'
  | 'jwt_tamper'
  | 'normal_traffic';

export interface SimulationResult {
  scenario: SimulationScenario;
  summary: string;
  pod: string;
  attackerIp?: string;
  dropId?: string;
}