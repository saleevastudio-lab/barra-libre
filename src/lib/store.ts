import { insideEtimos } from './etimos';

let etimosSession: SessionUser | null = null;
export function setEtimosSession(user: SessionUser) {
  etimosSession = user;
}

const SESSION_KEY = 'consumiciones.manager.v1';

/** True si la sesión actual es de manager. */
export function isManagerSession(): boolean {
  return getSession()?.role === 'manager';
}
// ---------- Sesión con código (login) ----------
// Los supervisores entran con su nombre + código 0000; el manager solo con
// el código 4444. La sesión vive en la pestaña (sessionStorage).

export const SUPERVISOR_CODE = '0000';
export const MANAGER_CODE = '4444';

export interface SessionUser {
  role: 'manager' | 'supervisor';
  name: string;
}

export function getSession(): SessionUser | null {
  if (insideEtimos) return etimosSession;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SessionUser>;
    if (p.role !== 'manager' && p.role !== 'supervisor') return null;
    if (typeof p.name !== 'string' || !p.name.trim()) return null;
    if (p.role === 'manager' && p.name === 'Manager') return null;
    return {
      role: p.role,
      name: p.name,
    };
  } catch {
    return null;
  }
}

export function startSession(user: SessionUser): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

/** Nombre del usuario actual para firmar registros y constancias. */
export function currentUserName(): string {
  const u = getSession();
  if (!u) return '';
  return u.role === 'manager' ? (u.name || 'Manager') : u.name;
}