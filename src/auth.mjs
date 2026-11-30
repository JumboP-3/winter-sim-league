import { scrypt, randomBytes, timingSafeEqual, createHmac } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export async function hashSecret(value) {
  const salt = randomBytes(16);
  const N = 16384;
  const r = 8;
  const p = 1;
  const dkLen = 32;
  const hash = await scryptAsync(value, salt, dkLen, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${Buffer.from(hash).toString("base64")}`;
}

export async function verifySecret(value, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, Ns, rs, ps, saltB64, hashB64] = parts;
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  if (!salt.length || !expected.length) return false;
  try {
    const hash = Buffer.from(
      await scryptAsync(value, salt, expected.length, { N: +Ns, r: +rs, p: +ps }),
    );
    if (hash.length !== expected.length) return false;
    return timingSafeEqual(hash, expected);
  } catch {
    return false;
  }
}

export function signSession(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readSession(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function randomPassword(bytes = 9) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const buf = randomBytes(bytes);
  let s = "";
  for (const b of buf) s += alphabet[b % alphabet.length];
  return s;
}

export function joinCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const buf = randomBytes(6);
  let s = "";
  for (const b of buf) s += alphabet[b % alphabet.length];
  return s;
}

export function newId() {
  return randomBytes(8).toString("hex");
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function isEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const loginAttempts = new Map();

export function rateLimitLogin(key, limit = 12, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const row = loginAttempts.get(key) || { n: 0, start: now };
  if (now - row.start > windowMs) {
    loginAttempts.set(key, { n: 1, start: now });
    return true;
  }
  row.n += 1;
  loginAttempts.set(key, row);
  return row.n <= limit;
}

export function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

export function isUsername(value) {
  return /^[a-zA-Z][a-zA-Z0-9_-]{2,23}$/.test(String(value || "").trim());
}

export function usernameEmail(username) {
  return `${normalizeUsername(username)}@users.invalid`;
}
