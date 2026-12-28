import pg from "pg";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
const { Pool } = pg;
let pool;
export function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
  return pool;
}
export function send(res, status, data, headers={}) {
  res.statusCode=status; res.setHeader("Content-Type","application/json; charset=utf-8");
  for (const [k,v] of Object.entries(headers)) res.setHeader(k,v);
  res.end(JSON.stringify(data));
}
export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw=""; for await (const chunk of req) { raw += chunk; if (raw.length > 4_000_000) throw new Error("حجم البيانات كبير؛ اختر صورة أصغر"); }
  return raw ? JSON.parse(raw) : {};
}
export function hashPassword(password, salt=randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(password,salt,64).toString("hex");
}
export function verifyPassword(password, stored) {
  const [salt,hex] = String(stored).split(":"); if(!salt||!hex) return false;
  const actual=scryptSync(password,salt,64); const expected=Buffer.from(hex,"hex");
  return actual.length===expected.length && timingSafeEqual(actual,expected);
}
function sign(value) { return createHmac("sha256",process.env.SESSION_SECRET).update(value).digest("base64url"); }
export function makeSession(email) {
  const payload=Buffer.from(JSON.stringify({email,exp:Date.now()+7*86400000})).toString("base64url");
  return payload+"."+sign(payload);
}
export function sessionEmail(req) {
  const cookie=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("makhwar_session="));
  if(!cookie||!process.env.SESSION_SECRET) return null;
  const token=decodeURIComponent(cookie.slice("makhwar_session=".length)); const [payload,sig]=token.split(".");
  if(!payload||!sig) return null;
  const expected=sign(payload); const a=Buffer.from(sig),b=Buffer.from(expected);
  if(a.length!==b.length||!timingSafeEqual(a,b)) return null;
  try { const data=JSON.parse(Buffer.from(payload,"base64url").toString()); return data.exp>Date.now()?data.email:null; } catch { return null; }
}
export function requireAdmin(req,res) {
  const email=sessionEmail(req); if(!email){send(res,401,{error:"يلزم تسجيل الدخول"});return null;} return email;
}

export default function handler(req,res) { res.statusCode=404; res.end("Not found"); }
