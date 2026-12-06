import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const PASS_HASH = "0ac29f603ee3855d9e63de2ca17b196f3d8bb2a5c190de4f89ce92b4c59ee7fb";
const OWNER = "youssef sameh hasen";
const TOKEN_KEY = "jahez-vault-hmac-v1";

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function unlockVault(name: string, password: string) {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  const hash = createHash("sha256").update(password).digest("hex");
  if (normalized !== OWNER || !same(hash, PASS_HASH)) return null;
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const body = String(exp);
  const sig = createHmac("sha256", TOKEN_KEY).update(body).digest("hex");
  return `${body}.${sig}`;
}

export function verifyVault(token: string) {
  const [body, sig] = token.split(".");
  if (!body || !sig || sig.length !== 64) return false;
  const exp = Number(body);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = createHmac("sha256", TOKEN_KEY).update(body).digest("hex");
  return same(sig, expected);
}
