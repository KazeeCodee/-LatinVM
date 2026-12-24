import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const lifetime = 8 * 60 * 60;
const attempts = new Map();
const encode = data => data.toString('base64url');

export async function makeSecret(password) {
  const salt = encode(randomBytes(16));
  const hash = encode(await derive(password, salt, 64));
  return [salt, hash, encode(randomBytes(32))].join('.');
}

function equal(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function adminAuth(req, res, secret, local = false) {
  const [salt, hash, key] = (secret || '').trim().split('.');
  if (!salt || hash?.length !== 86 || key?.length !== 43) return null;
  const name = local ? 'latinvm-dev' : '__Host-latinvm';
  const sign = value => createHmac('sha256', key).update(value).digest('base64url');
  const setCookie = (value, age) => {
    res.setHeader('Set-Cookie', name + '=' + value + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age + (local ? '' : '; Secure'));
  };
  return {
    valid() {
      const cookie = (req.headers.cookie || '').split(/;\s*/).find(item => item.startsWith(name + '='));
      if (!cookie) return false;
      const [expiry, nonce, mac] = cookie.slice(name.length + 1).split('.');
      return Number(expiry) > Date.now() && !!mac && equal(sign(expiry + '.' + nonce), mac);
    },
    async login(password) {
      const ip = (local ? req.socket.remoteAddress : req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip']) || 'unknown';
      const now = Date.now();
      if (attempts.size > 1000) {
        for (const [id, entry] of attempts) if (entry.until < now) attempts.delete(id);
      }
      let counter = attempts.get(ip);
      if (!counter || counter.until <= now) {
        counter = { tries: 0, until: now + 5 * 60 * 1000 };
        attempts.set(ip, counter);
      }
      if (++counter.tries > 8) return 429;
      if (typeof password !== 'string' || !password || password.length > 256 ||
          !equal(encode(await derive(password, salt, 64)), hash)) return 401;
      attempts.delete(ip);
      const payload = (Date.now() + lifetime * 1000) + '.' + encode(randomBytes(20));
      setCookie(payload + '.' + sign(payload), lifetime);
      return 200;
    },
    logout() { setCookie('', 0); },
  };
}
