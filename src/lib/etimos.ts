import type { SessionUser } from './store';

export const insideEtimos = window.location.pathname.startsWith('/api/staff/banquetes/');
const moduleUrl = '/api/staff/banquetes';
export const etimosDataUrl = window.location.origin + moduleUrl + '/supabase';

export async function fetchEtimosSession(): Promise<SessionUser> {
  const response = await fetch(moduleUrl + '/session', { cache: 'no-store' });
  if (!response.ok) throw new Error('Vuelve a iniciar sesión en EtimOs para abrir Barra Libre.');
  const user = await response.json() as Partial<SessionUser>;
  if (typeof user.name !== 'string' || (user.role !== 'manager' && user.role !== 'supervisor'))
    throw new Error('No se pudo identificar tu perfil de Banquetes.');
  return { name: user.name, role: user.role };
}
