import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { EventoDraft, Grupo } from './types';

export type SeccionConstancia = 'comida' | 'bebida' | 'manteleria';

/** Constancia de escandallo (comida, bebida o mantelería) para Telegram. */
export function buildConstancia(
  grupo: Grupo,
  evento: EventoDraft,
  seccion: SeccionConstancia,
  lineas: { nombre: string; cantidad: number; coste: number | null; total: number }[],
  total: number,
  registradoPor = '',
): string {
  const titulo =
    seccion === 'comida'
      ? 'COMIDA (cocina)'
      : seccion === 'bebida'
        ? 'BEBIDA (barra)'
        : 'MANTELERÍA (lavandería)';
  const rows = lineas
    .map(
      (l) =>
        `• ${l.nombre} × ${l.cantidad} — ${l.total.toFixed(2).replace('.', ',')} €`,
    )
    .join('\n');
  return [
    `${titulo}`,
    `Grupo: ${grupo.nombre}${grupo.os ? ` · OS ${grupo.os}` : ''}`,
    `Evento: ${(evento.nombre || `Evento ${evento.orden}`)}${evento.fecha ? ` · ${evento.fecha}` : ''}`,
    '',
    rows || '(sin líneas)',
    '',
    `Total: ${total.toFixed(2).replace('.', ',')} €`,
    registradoPor ? `Registrado por: ${registradoPor}` : '',
  ]
    .filter((l) => l !== '')
    .join('\n');
}

export async function sendToTelegram(text: string): Promise<void> {
  if (!supabase) throw new Error('Supabase no configurado.');
  const { error } = await supabase.functions.invoke('enviar-telegram', { body: { text } });
  if (error instanceof FunctionsHttpError) {
    const data = await error.context.json().catch(() => null);
    throw new Error(data?.message || 'No se pudo enviar a Telegram.');
  }
  if (error) throw new Error('No se pudo conectar con el servicio de Telegram.');
}
