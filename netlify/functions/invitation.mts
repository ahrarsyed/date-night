import {createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import {invitation} from '../../src/config';

type RequestBody = Record<string, unknown>;
const sign = (value: string, secret: string) => createHmac('sha256', secret).update(value).digest('base64url');
const equal = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};
const json = (status: number, data: unknown) => new Response(JSON.stringify(data), {
  status,
  headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'},
});

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json(405, {error: 'Method not allowed'});

  const {BIRTHDAY_PIN, SESSION_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID} = process.env;
  if (!BIRTHDAY_PIN || !/^\d{8}$/.test(BIRTHDAY_PIN) || !SESSION_SECRET || SESSION_SECRET.length < 32) {
    return json(503, {error: 'The invitation is not configured yet.'});
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json(400, {error: 'Invalid request'});
    }
    if (!body || typeof body !== 'object') return json(400, {error: 'Invalid request'});
    const data = body as RequestBody;

    if (data.action === 'verify') {
      if (typeof data.pin !== 'string' || !equal(data.pin, BIRTHDAY_PIN)) {
        return json(401, {error: 'That doesn’t seem quite right. Please try again.'});
      }
      const payload = `${Date.now() + 12 * 60 * 60 * 1000}.${randomBytes(16).toString('base64url')}`;
      return json(200, {token: `${payload}.${sign(payload, SESSION_SECRET)}`});
    }

    const token = typeof data.token === 'string' ? data.token.split('.') : [];
    if (token.length !== 3 || !/^\d+$/.test(token[0]) || Number(token[0]) < Date.now() || !equal(token[2], sign(`${token[0]}.${token[1]}`, SESSION_SECRET))) {
      return json(401, {error: 'Please open the invitation again.'});
    }
    if (data.action !== 'select' || typeof data.restaurant !== 'string') return json(400, {error: 'Invalid request'});

    const restaurant = invitation.restaurants.find(item => item.id === data.restaurant);
    const name = data.restaurant === 'custom' && typeof data.customName === 'string' ? data.customName.trim() : restaurant?.name;
    if (!name || name.length > 100 || /[\r\n]/.test(name)) return json(400, {error: 'Please enter a valid restaurant name.'});
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
      return json(503, {error: 'Your choice could not be sent. Please try again later.'});
    }

    const timestamp = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'full',
      timeStyle: 'medium',
    }).format(new Date());
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({chat_id: TELEGRAM_CHAT_ID, text: `Project Date Night ♡\nShe chose ${name}!\nDinner: 7:30 PM IST\nSelected: ${timestamp} IST`}),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return json(502, {error: 'Your choice could not be sent. Please try again.'});
    return json(200, {ok: true});
  } catch {
    return json(500, {error: 'Something went wrong. Please try again.'});
  }
}