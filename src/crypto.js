// Hachage des mots de passe (PBKDF2-SHA256, 100 000 itérations = maximum autorisé par Cloudflare Workers).
const enc = new TextEncoder();
const b64 = u8 => btoa(String.fromCharCode(...u8)), ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pbkdf2(pw, salt, it) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: it }, k, 256));
}
export async function hashPw(pw, it = 100000) {
  const s = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${it}$${b64(s)}$${b64(await pbkdf2(pw, s, it))}`;
}
export async function checkPw(pw, h) {
  const [t, it, s, k] = String(h || "").split("$"); if (t !== "pbkdf2" || !s || !k) return false;
  const a = await pbkdf2(pw, ub64(s), +it), b = ub64(k);
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}
export const token = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
