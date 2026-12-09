import {createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {invitation} from '../src/config';

type Request = IncomingMessage & {body?: unknown};
const sign = (value: string, secret: string) => createHmac('sha256', secret).update(value).digest('base64url');
const equal = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export default async function handler(req: Request, res: ServerResponse) {
  const send = (status: number, data: unknown) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)); };
  if (req.method !== 'POST') return send(405, {error: 'Method not allowed'});
  const {BIRTHDAY_PIN, SESSION_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID} = process.env;
  if (!BIRTHDAY_PIN || !/^\d{8}$/.test(BIRTHDAY_PIN) || !SESSION_SECRET || SESSION_SECRET.length < 32) return send(503, {error: 'The invitation is not configured yet.'});
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') return send(400, {error: 'Invalid request'});
    if (body.action === 'verify') {
      if (typeof body.pin !== 'string' || !equal(body.pin, BIRTHDAY_PIN)) return send(401, {error: 'That doesn’t seem quite right. Please try again.'});
      const payload = `${Date.now() + 12 * 60 * 60 * 1000}.${randomBytes(16).toString('base64url')}`;
      return send(200, {token: `${payload}.${sign(payload, SESSION_SECRET)}`});
    }
    const token = typeof body.token === 'string' ? body.token.split('.') : [];
    if (token.length !== 3 || !/^\d+$/.test(token[0]) || Number(token[0]) < Date.now() || !equal(token[2], sign(`${token[0]}.${token[1]}`, SESSION_SECRET))) return send(401, {error: 'Please open the invitation again.'});
    if (body.action !== 'select' || typeof body.restaurant !== 'string') return send(400, {error: 'Invalid request'});
    const restaurant = invitation.restaurants.find(r => r.id === body.restaurant);
    const name = body.restaurant === 'custom' && typeof body.customName === 'string' ? body.customName.trim() : restaurant?.name;
    if (!name || name.length > 100 || /[\r\n]/.test(name)) return send(400, {error: 'Please enter a valid restaurant name.'});
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return send(503, {error: 'Your choice could not be sent. Please try again later.'});
    const timestamp = new Intl.DateTimeFormat('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'medium'}).format(new Date());
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({chat_id: TELEGRAM_CHAT_ID, text: `Project Date Night ♡\nShe chose ${name}!\nDinner: 7:30 PM IST\nSelected: ${timestamp} IST`}), signal: AbortSignal.timeout(10000)});
    if (!response.ok) return send(502, {error: 'Your choice could not be sent. Please try again.'});
    return send(200, {ok: true});
  } catch { return send(500, {error: 'Something went wrong. Please try again.'}); }
}
