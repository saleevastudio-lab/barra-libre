import { createClient } from 'npm:@supabase/supabase-js@2';

const origin = 'https://saleevastudio-lab.github.io';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  Vary: 'Origin',
};

function reply(status: number, message: string) {
  return new Response(JSON.stringify({ message }), { status, headers });
}

// Accept report rows and short labels, with no markup, links or mentions.
const label = "[\\p{L}\\p{M}\\p{N} ()ºª°'’&,·+_%/.-]{1,160}";
const quantity = '\\d+(?:[.,]\\d+)?';
const money = '-?\\d+,\\d{2} €';
const row = new RegExp(`^• ${label} × ${quantity} — ${money}$`, 'u');
const group = new RegExp(`^Grupo: ${label}$`, 'u');
const event = new RegExp(`^Evento: ${label}$`, 'u');
const author = new RegExp(`^Registrado por: ${label}$`, 'u');
const total = new RegExp(`^Total: ${money}$`);
const titles = new Set(['COMIDA (cocina)', 'BEBIDA (barra)', 'MANTELERÍA (lavandería)']);

function validReport(text: string) {
  if (!text || text.length > 3900 || /[\p{L}\p{N}-]\.[\p{L}]{2,}|\/\/|[\p{L}\p{N}]+\/[\p{L}]{2,}/u.test(text)) return false;
  const lines = text.split('\n');
  if (!author.test(lines.pop() ?? '')) return false;
  return lines.length >= 5 &&
    titles.has(lines[0]) &&
    group.test(lines[1]) &&
    event.test(lines[2]) &&
    total.test(lines.at(-1) ?? '') &&
    lines.slice(3, -1).every((line) => row.test(line) || line === '(sin líneas)');
}

async function isEtimosRequest(request: Request) {
  const secret = Deno.env.get('ETIMOS_REPORT_SECRET');
  const supplied = request.headers.get('x-etimos-report-secret');
  if (request.method !== 'POST' || !secret || !supplied) return false;
  const encoder = new TextEncoder();
  const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
  const [expected, actual] = await Promise.all([hash(secret), hash(supplied)]);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected[i] ^ actual[i];
  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.headers.get('Origin') !== origin && !(await isEtimosRequest(request)))
    return reply(403, 'Origen no permitido.');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405, 'Método no permitido.');
  const reader = request.body?.getReader();
  if (!reader) return reply(400, 'Petición vacía.');

  try {
    let size = 0;
    let input = '';
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16000) {
        await reader.cancel();
        return reply(413, 'La constancia es demasiado larga.');
      }
      input += decoder.decode(value, { stream: true });
    }
    input += decoder.decode();
    let text: unknown;
    try {
      text = JSON.parse(input)?.text;
    } catch {
      return reply(400, 'Petición incorrecta.');
    }
    if (typeof text !== 'string' || !validReport(text)) {
      return reply(400, 'Revisa que la constancia no tenga enlaces ni caracteres especiales y que no sea demasiado larga.');
    }

    const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
    const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
    if (!token || !/^\d+:[\w-]+$/.test(token) || !chatId || !/^-\d+$/.test(chatId)) {
      return reply(503, 'El envío a Telegram está pendiente de configurar.');
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    const { data: reservation, error } = await supabase.rpc('reserve_telegram_report', { fingerprint });
    if (error) return reply(503, 'El envío a Telegram no está disponible.');
    if (reservation === 'duplicate') return reply(409, 'Esta constancia ya se solicitó recientemente.');
    if (reservation !== 'accepted') return reply(429, 'Hay demasiados envíos. Espera un minuto.');

    const result = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok || !(await result.json()).ok) return reply(502, 'Telegram rechazó el envío.');
    return reply(200, 'Enviado a Telegram.');
  } catch {
    return reply(503, 'No se pudo confirmar el envío a Telegram.');
  }
});
