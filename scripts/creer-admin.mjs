// Crée (ou réinitialise) un compte administrateur. Usage : npm run admin -- "adresse@exemple.com" "MotDePasse" [--local]
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
const [email, pw, opt] = process.argv.slice(2);
if (!email || !/^\S+@\S+\.\S+$/.test(email) || !pw || pw.length < 8) { console.error('Usage : npm run admin -- "adresse@exemple.com" "MotDePasse(8 car. min.)" [--local]'); process.exit(1); }
const salt = randomBytes(16), it = 100000;
const hash = `pbkdf2$${it}$${salt.toString("base64")}$${pbkdf2Sync(pw, salt, it, 32, "sha256").toString("base64")}`;
const q = s => s.replace(/'/g, "''");
writeFileSync("tmp-admin.sql", `INSERT INTO users(email, profil, hash, actif, created) VALUES('${q(email.toLowerCase())}', 'admin', '${hash}', 1, ${Date.now()}) ON CONFLICT(email) DO UPDATE SET profil = 'admin', hash = excluded.hash, actif = 1;`);
try { execFileSync("npx", ["wrangler", "d1", "execute", "ia-dakar", opt === "--local" ? "--local" : "--remote", "--file=tmp-admin.sql"], { stdio: "inherit", shell: process.platform === "win32" }); }
finally { unlinkSync("tmp-admin.sql"); }
console.log("Administrateur prêt :", email.toLowerCase());
