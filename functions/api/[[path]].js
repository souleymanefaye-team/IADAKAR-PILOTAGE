// API de la plateforme (Cloudflare Pages Functions + base D1). Authentification, droits et validation côté serveur.
import C from "../../src/config.js";
import { hashPw, checkPw, token, sha256 } from "../../src/crypto.js";

const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...h } });
const E = (s, m) => J({ error: m }, s);
const now = () => Date.now(), RUB = Object.keys(C.F);
const okProfil = p => ["admin", "ia", "pl"].includes(p) || (typeof p === "string" && ((p.startsWith("b:") && RUB.includes(p.slice(2))) || (/^[ia]:/.test(p) && C.IEF.includes(p.slice(2)))));
const allData = u => u.profil === "admin" || u.profil === "ia";
const adm = u => u.profil === "admin";
const vr = (u, r, i) => allData(u) || u.profil === "i:" + i || u.profil === "b:" + r;
const wr = (u, r, i) => vr(u, r, i) || u.profil === "a:" + i;                             // saisit
const planif = u => ["admin", "ia", "pl"].includes(u.profil);
const num = v => Number.isInteger(v) && v >= 0 && v <= 1e7;
const idOf = (r, an, i, c) => C.U[r] ? [r, an, C.IEF.indexOf(i), C.hs(c)].join("_") : [r, an, C.IEF.indexOf(i), C.GEO[i].indexOf(c)].join("_");
const etId = (r, i, n) => [r, C.IEF.indexOf(i), C.hs(n)].join("_");
const cookie = (v, age, url) => `sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}` + (url.protocol === "https:" ? "; Secure" : "");

async function session(db, request) {
  const tk = (request.headers.get("Cookie") || "").split(";").map(s => s.trim()).find(s => s.startsWith("sid="));
  if (!tk) return null; const th = await sha256(tk.slice(4));
  const u = await db.prepare("SELECT u.id, u.email, u.profil FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.exp > ? AND u.actif = 1").bind(th, now()).first();
  return u ? { ...u, th } : null;
}
async function login(db, request, body, url) {
  const ip = request.headers.get("CF-Connecting-IP") || "?", t = now();
  const r = await db.prepare("SELECT n, t FROM essais WHERE ip = ?").bind(ip).first();
  if (r && t - r.t <= 9e5 && r.n >= 10) return E(429, "Trop de tentatives, réessayez dans quelques minutes.");
  const email = String(body.email || "").trim().toLowerCase(), pw = String(body.password || "");
  const u = email ? await db.prepare("SELECT id, email, profil, hash, actif FROM users WHERE email = ?").bind(email).first() : null;
  const ok = u && u.actif === 1 ? await checkPw(pw, u.hash) : (await hashPw(pw), false);
  if (!ok) {
    await db.prepare("INSERT INTO essais(ip, n, t) VALUES(?, 1, ?) ON CONFLICT(ip) DO UPDATE SET n = CASE WHEN ? - t > 900000 THEN 1 ELSE n + 1 END, t = CASE WHEN ? - t > 900000 THEN ? ELSE t END").bind(ip, t, t, t, t).run();
    return E(401, "Identifiant ou mot de passe incorrect.");
  }
  const tok = token();
  await db.batch([
    db.prepare("DELETE FROM essais WHERE ip = ?").bind(ip),
    db.prepare("DELETE FROM sessions WHERE exp < ?").bind(t),
    db.prepare("INSERT INTO sessions(token_hash, user_id, exp) VALUES(?, ?, ?)").bind(await sha256(tok), u.id, t + 12 * 36e5)]);
  return J({ id: u.id, email: u.email, profil: u.profil }, 200, { "Set-Cookie": cookie(tok, 43200, url) });
}

async function putFiche(db, u, id, b) {
  const { r, an, ief, com } = b;
  if (!C.F[r] || !C.IEF.includes(ief) || !/^\d{4}-\d{4}$/.test(an) || typeof com !== "string" || !com || com.length > 150) return E(400, "Données invalides");
  if (!C.U[r] && !C.GEO[ief].includes(com)) return E(400, "Données invalides");
  const st = b.st === "valide" ? "valide" : "saisi";
  if (!(st === "valide" ? vr(u, r, ief) : wr(u, r, ief))) return E(403, "Droits insuffisants");
  if (idOf(r, an, ief, com) !== id) return E(400, "Identifiant incohérent");
  const ex = await db.prepare("SELECT st, deleted FROM fiches WHERE id = ?").bind(id).first();
  if (ex && !ex.deleted && ex.st === "valide" && !vr(u, r, ief)) return E(403, "Fiche validée : modification réservée à l'inspecteur ou au chargé de bureau");
  if (C.U[r]) { const e = await db.prepare("SELECT deleted FROM etab WHERE id = ?").bind(etId(r, ief, com)).first(); if (!e || e.deleted) return E(400, "Établissement non enregistré"); }
  const d = {}; for (const k of C.F[r]) { if (!num(b[k])) return E(400, "Valeur invalide : " + k); d[k] = b[k]; }
  await db.prepare("INSERT INTO fiches(id, r, an, ief, com, st, data, par, ts, deleted) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, 0) ON CONFLICT(id) DO UPDATE SET r = excluded.r, an = excluded.an, ief = excluded.ief, com = excluded.com, st = excluded.st, data = excluded.data, par = excluded.par, ts = excluded.ts, deleted = 0")
    .bind(id, r, an, ief, com, st, JSON.stringify(d), u.email, now()).run();
  return J({ ok: 1 });
}

async function users(db, u, m, b, body) {
  if (!b && m === "GET") {
    const fields = "id, email, prenom, nom, ief, telephone, profil, actif";
    let query;
    if (adm(u)) query = db.prepare(`SELECT ${fields} FROM users ORDER BY email`);
    else if (u.profil.startsWith("i:") && C.IEF.includes(u.profil.slice(2))) query = db.prepare(`SELECT ${fields} FROM users WHERE ief = ? ORDER BY email`).bind(u.profil.slice(2));
    else return E(403, "Liste réservée à l’administrateur ou à l’inspecteur de l’IEF");
    const { results } = await query.all();
    return J({ users: results.map(x => ({ ...x, actif: !!x.actif })) });
  }
  if (!adm(u)) return E(403, "Réservé à l'administrateur");
  if (!b && m === "POST") {
    const prenom = String(body.prenom || "").trim(), nom = String(body.nom || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const ief = String(body.ief || ""), telephone = String(body.telephone || "").trim(), phoneDigits = telephone.replace(/\D/g, "");
    const profil = String(body.profil || "");
    if (!prenom || prenom.length > 80 || !nom || nom.length > 80 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !C.IEF.includes(ief) || telephone.length > 24 || !/^\+?[\d ().-]+$/.test(telephone) || phoneDigits.length < 7 || phoneDigits.length > 15 || String(body.password || "").length < 8 || !okProfil(profil) || (/^[ia]:/.test(profil) && profil.slice(2) !== ief)) return E(400, "Prénom, nom, e-mail, téléphone et IEF valides requis ; mot de passe de 8 caractères minimum et profil cohérent avec l’IEF.");
    try { await db.prepare("INSERT INTO users(email, prenom, nom, ief, telephone, profil, hash, actif, created) VALUES(?, ?, ?, ?, ?, ?, ?, 1, ?)").bind(email, prenom, nom, ief, telephone, profil, await hashPw(String(body.password)), now()).run(); }
    catch (e) { return E(409, "Adresse déjà utilisée"); }
    return J({ ok: 1 });
  }
  const id = +b; if (!Number.isInteger(id)) return E(400, "Identifiant invalide");
  const self = id === u.id;
  if (m === "PATCH") {
    if (self && (body.profil !== undefined || body.actif !== undefined)) return E(403, "Vous ne pouvez pas modifier votre propre profil ni votre statut");
    if (body.profil !== undefined && !okProfil(body.profil)) return E(400, "Profil invalide");
    if (body.ief !== undefined && !C.IEF.includes(body.ief)) return E(400, "IEF invalide");
    if (body.profil !== undefined && /^[ia]:/.test(body.profil) && body.profil.slice(2) !== body.ief) return E(400, "Le profil et l’IEF rattachée doivent correspondre");
    if (body.password !== undefined && String(body.password).length < 8) return E(400, "Mot de passe : 8 caractères minimum");
    const st = [];
    if (body.profil !== undefined) st.push(db.prepare("UPDATE users SET profil = ? WHERE id = ?").bind(body.profil, id));
    if (body.ief !== undefined) st.push(db.prepare("UPDATE users SET ief = ? WHERE id = ?").bind(body.ief, id));
    if (body.actif !== undefined) st.push(db.prepare("UPDATE users SET actif = ? WHERE id = ?").bind(body.actif ? 1 : 0, id));
    if (body.password !== undefined) st.push(db.prepare("UPDATE users SET hash = ? WHERE id = ?").bind(await hashPw(String(body.password)), id));
    if (body.actif === false || (body.password !== undefined && !self)) st.push(db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id));
    if (st.length) await db.batch(st);
    return J({ ok: 1 });
  }
  if (m === "DELETE") { if (self) return E(403, "Vous ne pouvez pas supprimer votre propre compte"); await db.batch([db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id), db.prepare("DELETE FROM users WHERE id = ?").bind(id)]); return J({ ok: 1 }); }
  return E(405, "Méthode non autorisée");
}

export async function onRequest({ request, env }) {
  const db = env.DB; if (!db) return E(500, "Base de données non liée : le binding « DB » est manquant");
  const url = new URL(request.url), [a, b] = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean), m = request.method;
  try {
    let body = {};
    if (m !== "GET") {
      const o = request.headers.get("Origin"); if (o && o !== url.origin) return E(403, "Origine refusée");
      const t = await request.text(); if (t) { try { body = JSON.parse(t); } catch (e) { return E(400, "JSON invalide"); } }
    }
    if (a === "login" && m === "POST") return await login(db, request, body, url);
    if (a === "logout" && m === "POST") {
      const u = await session(db, request); if (u) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(u.th).run();
      return J({ ok: 1 }, 200, { "Set-Cookie": cookie("", 0, url) });
    }
    const u = await session(db, request); if (!u) return E(401, "Non connecté");
    if (a === "me") return J({ id: u.id, email: u.email, profil: u.profil });
    if (a === "users") return await users(db, u, m, b, body);
    if (a === "data" && m === "GET") {
      const since = Math.max(0, +url.searchParams.get("since") || 0), t = now() - 5000;
      const [f, e, c] = await db.batch(["fiches", "etab", "cal"].map(x => db.prepare(`SELECT * FROM ${x} WHERE ts > ?`).bind(since)));
      return J({
        now: t,
        ief: f.results.map(x => x.deleted ? { id: x.id, deleted: true, ts: x.ts } : { id: x.id, r: x.r, an: x.an, ief: x.ief, com: x.com, st: x.st, ts: x.ts, par: x.par, ...JSON.parse(x.data) }),
        etab: e.results.map(x => x.deleted ? { id: x.id, deleted: true, ts: x.ts } : { id: x.id, r: x.r, ief: x.ief, nom: x.nom, ts: x.ts }),
        cal: c.results.map(x => ({ id: x.id, an: x.an, r: x.r, date: x.date, ts: x.ts }))
      });
    }
    if (a === "ief" && m === "PUT" && b) return await putFiche(db, u, b, body);
    if (a === "ief" && m === "DELETE" && b) {
      const x = await db.prepare("SELECT r, ief, deleted FROM fiches WHERE id = ?").bind(b).first();
      if (!x || x.deleted) return J({ ok: 1 }); if (!vr(u, x.r, x.ief)) return E(403, "Droits insuffisants");
      await db.prepare("UPDATE fiches SET deleted = 1, data = '{}', ts = ? WHERE id = ?").bind(now(), b).run(); return J({ ok: 1 });
    }
    if (a === "etab" && m === "PUT" && b) {
      const { r, ief, nom } = body;
      if (!C.U[r] || !C.IEF.includes(ief) || typeof nom !== "string" || !nom.trim() || nom.length > 150) return E(400, "Données invalides");
      if (!vr(u, r, ief)) return E(403, "Droits insuffisants"); if (etId(r, ief, nom) !== b) return E(400, "Identifiant incohérent");
      await db.prepare("INSERT INTO etab(id, r, ief, nom, ts, deleted) VALUES(?, ?, ?, ?, ?, 0) ON CONFLICT(id) DO UPDATE SET nom = excluded.nom, ts = excluded.ts, deleted = 0").bind(b, r, ief, nom, now()).run(); return J({ ok: 1 });
    }
    if (a === "etab" && m === "DELETE" && b) {
      const x = await db.prepare("SELECT r, ief, nom, deleted FROM etab WHERE id = ?").bind(b).first();
      if (!x || x.deleted) return J({ ok: 1 }); if (!vr(u, x.r, x.ief)) return E(403, "Droits insuffisants");
      const t = now();
      await db.batch([db.prepare("UPDATE etab SET deleted = 1, ts = ? WHERE id = ?").bind(t, b), db.prepare("UPDATE fiches SET deleted = 1, data = '{}', ts = ? WHERE r = ? AND ief = ? AND com = ? AND deleted = 0").bind(t, x.r, x.ief, x.nom)]);
      return J({ ok: 1 });
    }
    if (a === "cal" && m === "PUT" && b) {
      const { an, r, date } = body;
      if (!planif(u)) return E(403, "Droits insuffisants");
      if (!C.F[r] || !/^\d{4}-\d{4}$/.test(an) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || b !== an + "_" + r) return E(400, "Données invalides");
      await db.prepare("INSERT INTO cal(id, an, r, date, ts) VALUES(?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET date = excluded.date, ts = excluded.ts").bind(b, an, r, date, now()).run(); return J({ ok: 1 });
    }
    return E(404, "Introuvable");
  } catch (e) { console.error(e); return E(500, "Erreur serveur"); }
}
