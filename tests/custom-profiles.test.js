import test from "node:test";
import assert from "node:assert/strict";
import C from "../src/config.js";
import { onRequest } from "../functions/api/[[path]].js";

const sessionToken = "custom-profile-test-session";
const profile = {
  id: 5, nom: "Lecture élémentaire", rubriques: '["elem"]',
  lecture: 1, saisie: 0, gestion: 0, calendrier: 1
};
const user = {
  id: 12, email: "agent@example.sn", profil: "c:5",
  ief: "Dakar-Plateau", custom_profile_id: 5
};
const ficheId = (r, an, ief, com) => C.U[r]
  ? [r, an, C.IEF.indexOf(ief), C.hs(com)].join("_")
  : [r, an, C.IEF.indexOf(ief), C.GEO[ief].indexOf(com)].join("_");

class Statement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.params = []; }
  bind(...params) { this.params = params; return this; }
  async first() {
    if (this.sql.includes("FROM sessions s JOIN users")) return this.db.user;
    if (this.sql.includes("FROM custom_profiles WHERE id")) return this.db.profile;
    if (this.sql.includes("SELECT profil, ief FROM users WHERE id")) return { profil: "a:Dakar-Plateau", ief: "Dakar-Plateau" };
    if (this.sql.includes("FROM fiches WHERE id")) return null;
    if (this.sql.includes("FROM periodic_piece_types WHERE id")) return this.db.pieceTypes.find(x => x.id === this.params[0]) || null;
    if (this.sql.includes("MAX(piece) AS max_piece")) return { max_piece: Math.max(0, ...this.db.pieceStatuses.filter(x => x.type_id === this.params[0]).map(x => x.piece)) };
    return null;
  }
  async all() {
    if (this.sql.includes("FROM periodic_piece_types")) return { results: this.db.pieceTypes.filter(x => x.actif !== 0) };
    if (this.sql.includes("FROM periodic_piece_status")) {
      const [an, month, ...iefs] = this.params;
      return { results: this.db.pieceStatuses.filter(x => x.an === an && x.mois === month && iefs.includes(x.ief)) };
    }
    const [since, ief, ...rubriques] = this.params;
    if (this.sql.includes("FROM fiches WHERE ts")) return { results: this.db.fiches.filter(x => x.ts > since && x.ief === ief && rubriques.includes(x.r)) };
    if (this.sql.includes("FROM etab WHERE ts")) return { results: this.db.etabs.filter(x => x.ts > since && x.ief === ief && rubriques.includes(x.r)) };
    if (this.sql.includes("FROM cal_ief WHERE ts")) return { results: this.db.calendars.filter(x => x.ts > since && x.ief === ief && rubriques.includes(x.r)) };
    if (this.sql.includes("FROM dipe_syntheses WHERE ts")) {
      const scopedIef = /AND ief = \?/.test(this.sql), par = this.sql.includes("AND par = ?") ? this.params.at(-1) : null;
      return { results: this.db.syntheses.filter(x => x.ts > since && (!scopedIef || x.ief === ief) && (!par || x.par === par)) };
    }
    return { results: [] };
  }
  async run() {
    this.db.writes.push({ sql: this.sql, params: this.params });
    if (this.sql.startsWith("INSERT INTO periodic_piece_status")) {
      const [type_id, an, mois, ief, piece, etat, par, ts] = this.params;
      const current = this.db.pieceStatuses.find(x => x.type_id === type_id && x.an === an && x.mois === mois && x.ief === ief && x.piece === piece);
      if (current) Object.assign(current, { etat, par, ts });
      else this.db.pieceStatuses.push({ type_id, an, mois, ief, piece, etat, par, ts });
    }
    return { success: true };
  }
}

class Database {
  constructor() {
    this.user = user;
    this.profile = profile;
    this.writes = [];
    this.fiches = [
      { id: "allowed", r: "elem", an: "2025-2026", ief: "Dakar-Plateau", com: "Plateau", st: "saisi", ts: 1, par: "agent@example.sn", data: '{"g":1,"f":2}' },
      { id: "other-rubric", r: "sec", an: "2025-2026", ief: "Dakar-Plateau", com: "Plateau", st: "saisi", ts: 1, par: "other@example.sn", data: '{"g":3,"f":4}' },
      { id: "other-ief", r: "elem", an: "2025-2026", ief: "Grand Dakar", com: "Grand Dakar", st: "saisi", ts: 1, par: "other@example.sn", data: '{"g":5,"f":6}' }
    ];
    this.syntheses = [];
    this.pieceTypes = [{ id: 1, nom: "Rapport mensuel", quantite: 2, actif: 1 }];
    this.pieceStatuses = [
      { type_id: 1, an: "2025-2026", mois: 12, ief: "Dakar-Plateau", piece: 1, etat: "traite", ts: 1 },
      { type_id: 1, an: "2025-2026", mois: 12, ief: "Grand Dakar", piece: 1, etat: "en_cours", ts: 1 }
    ];
    this.etabs = [{ id: "school", r: "elem", ief: "Dakar-Plateau", nom: "École A", ts: 1, deleted: 0 }];
    this.calendars = [{ id: "2025-2026_elem_0", an: "2025-2026", r: "elem", ief: "Dakar-Plateau", date: "2026-03-01", ts: 1 }];
  }
  prepare(sql) { return new Statement(this, sql); }
  async batch(statements) {
    return Promise.all(statements.map(statement => statement.sql.trimStart().startsWith("SELECT") ? statement.all() : statement.run()));
  }
}

async function request(path, method = "GET", body) {
  const headers = { Cookie: `sid=${sessionToken}` };
  const hasBody = body !== undefined;
  if (hasBody) headers.Origin = "https://example.test";
  return onRequest({
    request: new Request(`https://example.test/api/${path}`, {
      method, headers: { ...headers, ...(hasBody ? { "Content-Type": "application/json" } : {}) },
      body: hasBody ? JSON.stringify(body) : undefined
    }),
    env: { DB: request.db, AI: request.ai }
  });
}

test.beforeEach(() => {
  request.db = new Database();
  request.ai = { calls: [], async run(model, input) { this.calls.push({ model, input }); return { response: "Constats et recommandations fondés sur les agrégats." }; } };
});

const analysisPayload = (overrides = {}) => ({
  r: "elem", an: "2025-2026", previousYear: "2024-2025", metric: "Effectif total",
  ief: "Dakar-Plateau", validatedOnly: false,
  rows: [{ ief: "Dakar-Plateau", currentValue: 3, previousValue: 0, delta: 3, records: 1, previousRecords: 0, submitted: 1, expected: 1, completion: 100 }],
  ...overrides
});

test("custom profile data is restricted to its IEF and rubrics", async () => {
  const response = await request("data?since=0");
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.ief.map(x => x.id), ["allowed"]);
  assert.deepEqual(result.etab.map(x => x.id), ["school"]);
  assert.deepEqual(result.cal.map(x => x.id), ["2025-2026_elem_0"]);
});

test("school infrastructure fields are accepted and saved for Daara data", async () => {
  request.db.user = { id: 1, email: "admin@example.sn", profil: "admin", ief: "Dakar-Plateau", custom_profile_id: null };
  const infrastructureFields = ["tb_good", "tb_bad", "boards", "offices", "classrooms_functional", "classrooms_nonfunctional"];
  for (const rubric of ["elem", "cf", "sec", "daara"]) {
    assert.ok(infrastructureFields.every(field => C.F[rubric].includes(field)));
  }
  const r = "daara", an = "2025-2026", ief = "Dakar-Plateau", com = "Plateau", id = ficheId(r, an, ief, com);
  const fields = Object.fromEntries(C.F[r].map(field => [field, 0]));
  Object.assign(fields, { tb_good: 12, tb_bad: 3, boards: 4, offices: 5, classrooms_functional: 6, classrooms_nonfunctional: 1 });
  const response = await request(`ief/${id}`, "PUT", { id, r, an, ief, com, st: "saisi", ...fields });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.fromEntries(infrastructureFields.map(field => [field, JSON.parse(request.db.writes.at(-1).params[6])[field]])), {
    tb_good: 12, tb_bad: 3, boards: 4, offices: 5, classrooms_functional: 6, classrooms_nonfunctional: 1
  });
});

test("IA can manage periodic piece types and invalid quantities are rejected", async () => {
  request.db.user = { ...user, profil: "ia", ief: "", custom_profile_id: null };
  const created = await request("periodic-piece-types", "POST", { nom: "Rapport trimestriel", quantite: 3 });
  assert.equal(created.status, 200);
  assert.equal(request.db.writes.at(-1).params[0], "Rapport trimestriel");
  const invalid = await request("periodic-piece-types", "POST", { nom: "Rapport invalide", quantite: 101 });
  assert.equal(invalid.status, 400);
  request.db.user = { ...user, profil: "i:Dakar-Plateau", custom_profile_id: null };
  const denied = await request("periodic-piece-types", "POST", { nom: "Interdit", quantite: 1 });
  assert.equal(denied.status, 403);
});

test("periodic piece statuses are limited to the assigned IEF and expected quantity", async () => {
  request.db.user = { ...user, profil: "i:Dakar-Plateau", custom_profile_id: null };
  const response = await request("periodic-pieces?an=2025-2026&month=12");
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).statuses.map(x => x.ief), ["Dakar-Plateau"]);

  const allowed = await request("periodic-pieces", "PUT", {
    typeId: 1, an: "2025-2026", month: 12, ief: "Dakar-Plateau", piece: 2, etat: "en_cours"
  });
  assert.equal(allowed.status, 200);
  assert.equal(request.db.pieceStatuses.at(-1).etat, "en_cours");
  const wrongIef = await request("periodic-pieces", "PUT", {
    typeId: 1, an: "2025-2026", month: 12, ief: "Grand Dakar", piece: 2, etat: "traite"
  });
  assert.equal(wrongIef.status, 403);
  const wrongQuantity = await request("periodic-pieces", "PUT", {
    typeId: 1, an: "2025-2026", month: 12, ief: "Dakar-Plateau", piece: 3, etat: "traite"
  });
  assert.equal(wrongQuantity.status, 400);
  const wrongStatus = await request("periodic-pieces", "PUT", {
    typeId: 1, an: "2025-2026", month: 12, ief: "Dakar-Plateau", piece: 1, etat: "en attente"
  });
  assert.equal(wrongStatus.status, 400);

  request.db.user = { ...user, profil: "ia", ief: "", custom_profile_id: null };
  const iaView = await request("periodic-pieces?an=2025-2026&month=12");
  assert.deepEqual([...new Set((await iaView.json()).statuses.map(x => x.ief))].sort(), ["Dakar-Plateau", "Grand Dakar"]);
  const iaUpdate = await request("periodic-pieces", "PUT", {
    typeId: 1, an: "2025-2026", month: 12, ief: "Grand Dakar", piece: 2, etat: "traite"
  });
  assert.equal(iaUpdate.status, 200);
});

test("periodic piece quantity cannot be lowered below an already tracked piece", async () => {
  request.db.user = { ...user, profil: "ia", ief: "", custom_profile_id: null };
  request.db.pieceStatuses.push({
    type_id: 1, an: "2025-2026", mois: 12, ief: "Dakar-Plateau", piece: 2, etat: "en_cours", ts: 1
  });
  const response = await request("periodic-piece-types/1", "PUT", { nom: "Rapport mensuel", quantite: 1 });
  assert.equal(response.status, 409);
  assert.equal(request.db.writes.length, 0);
});

test("AI analysis accepts aggregate data only within the custom profile scope", async () => {
  const response = await request("ai-analysis", "POST", analysisPayload());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).analysis, "Constats et recommandations fondés sur les agrégats.");
  assert.equal(request.ai.calls.length, 1);
  assert.equal(request.ai.calls[0].model, "@cf/meta/llama-3.1-8b-instruct");
  assert.match(request.ai.calls[0].input.prompt, /resultatsAgregesParIEF/);
  assert.doesNotMatch(request.ai.calls[0].input.prompt, /agent@example\.sn|École A/);
});

test("AI analysis rejects disallowed rubrics, IEFs, and non-aggregate fields", async () => {
  const nullBody = await request("ai-analysis", "POST", null);
  assert.equal(nullBody.status, 400);
  const disallowedRubric = await request("ai-analysis", "POST", analysisPayload({ r: "dipe" }));
  assert.equal(disallowedRubric.status, 403);
  const extraField = await request("ai-analysis", "POST", analysisPayload({
    rows: [{ ...analysisPayload().rows[0], nom: "Une personne" }]
  }));
  assert.equal(extraField.status, 400);
  request.db.user = { ...user, profil: "i:Dakar-Plateau", custom_profile_id: null };
  const crossIef = await request("ai-analysis", "POST", analysisPayload({
    ief: "Grand Dakar",
    rows: [{ ...analysisPayload().rows[0], ief: "Grand Dakar" }]
  }));
  assert.equal(crossIef.status, 403);
  assert.equal(request.ai.calls.length, 0);
});

test("AI analysis reports missing binding and model failures explicitly", async () => {
  request.ai = undefined;
  const missing = await request("ai-analysis", "POST", analysisPayload());
  assert.equal(missing.status, 503);
  request.ai = { async run() { throw new Error("model unavailable"); } };
  const failed = await request("ai-analysis", "POST", analysisPayload());
  assert.equal(failed.status, 502);
});

test("calendar-only profiles do not receive fiche or establishment data", async () => {
  request.db.profile = { ...profile, lecture: 0, saisie: 0, gestion: 0 };
  const response = await request("data?since=0");
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.ief, []);
  assert.deepEqual(result.etab, []);
  assert.deepEqual(result.cal.map(x => x.id), ["2025-2026_elem_0"]);
});

test("custom DIPE reports are limited to the assigned IEF", async () => {
  request.db.profile = { ...profile, rubriques: '["dipe"]' };
  request.db.syntheses = [
    { id: "2025-2026_0", an: "2025-2026", ief: "Dakar-Plateau", data: '{"activity_rooms":3}', par: "agent@example.sn", ts: 1 },
    { id: "2025-2026_1", an: "2025-2026", ief: "Grand Dakar", data: '{"activity_rooms":9}', par: "other@example.sn", ts: 1 }
  ];
  const response = await request("data?since=0");
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.dipeSyntheses.map(x => x.id), ["2025-2026_0"]);
});

test("standard DIPE access is restricted to DIPE roles and the user's IEF", async () => {
  request.db.user = { ...user, profil: "i:Dakar-Plateau", custom_profile_id: null };
  request.db.syntheses = [
    { id: "2025-2026_0", an: "2025-2026", ief: "Dakar-Plateau", data: '{"activity_rooms":3}', par: "agent@example.sn", ts: 1 },
    { id: "2025-2026_1", an: "2025-2026", ief: "Grand Dakar", data: '{"activity_rooms":9}', par: "other@example.sn", ts: 1 }
  ];
  const response = await request("data?since=0");
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).dipeSyntheses.map(x => x.id), ["2025-2026_0"]);
  request.db.user = { ...user, profil: "b:elem", custom_profile_id: null };
  const denied = await request("dipe-synthese/2025-2026_0", "PUT", {
    an: "2025-2026", ief: "Dakar-Plateau", data: { activity_rooms: 4 }
  });
  assert.equal(denied.status, 403);
  assert.equal(request.db.writes.length, 0);
});

test("IEF agent can save the DIPE synthesis only for their IEF", async () => {
  request.db.user = { ...user, profil: "a:Dakar-Plateau", custom_profile_id: null };
  const allowed = await request("dipe-synthese/2025-2026_0", "PUT", {
    an: "2025-2026", ief: "Dakar-Plateau", data: { activity_rooms: 4 }
  });
  assert.equal(allowed.status, 200);
  const denied = await request("dipe-synthese/2025-2026_1", "PUT", {
    an: "2025-2026", ief: "Grand Dakar", data: { activity_rooms: 4 }
  });
  assert.equal(denied.status, 403);
  assert.equal(request.db.writes.length, 1);
});

test("custom data-entry-only profile cannot read or overwrite shared DIPE reports", async () => {
  request.db.profile = { ...profile, rubriques: '["dipe"]', lecture: 0, saisie: 1 };
  request.db.syntheses = [
    { id: "2025-2026_0", an: "2025-2026", ief: "Dakar-Plateau", data: '{"activity_rooms":3}', par: "other@example.sn", ts: 1 }
  ];
  const response = await request("data?since=0");
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).dipeSyntheses, []);
  const write = await request("dipe-synthese/2025-2026_0", "PUT", {
    an: "2025-2026", ief: "Dakar-Plateau", data: { activity_rooms: 4 }
  });
  assert.equal(write.status, 403);
  assert.equal(request.db.writes.length, 0);
});

test("custom DIPE write access validates indicator keys and values", async () => {
  request.db.profile = { ...profile, rubriques: '["dipe"]', saisie: 1 };
  const id = "2025-2026_0";
  const allowed = await request(`dipe-synthese/${id}`, "PUT", {
    an: "2025-2026", ief: "Dakar-Plateau", data: { activity_rooms: 4 }
  });
  assert.equal(allowed.status, 200);
  assert.equal(request.db.writes.length, 1);
  assert.equal(request.db.writes[0].params[0], id);
  const invalid = await request(`dipe-synthese/${id}`, "PUT", {
    an: "2025-2026", ief: "Dakar-Plateau", data: { activity_rooms: -1 }
  });
  assert.equal(invalid.status, 400);
});

test("custom profile cannot write outside its assigned IEF or rubric", async () => {
  const disallowedRubric = "dipe";
  const ief = "Dakar-Plateau";
  const com = C.GEO[ief][0];
  const id = ficheId(disallowedRubric, "2025-2026", ief, com);
  const fields = Object.fromEntries(C.F[disallowedRubric].map(k => [k, 0]));
  const response = await request(`ief/${id}`, "PUT", { id, r: disallowedRubric, an: "2025-2026", ief, com, st: "saisi", ...fields });
  assert.equal(response.status, 403);
  assert.equal(request.db.writes.length, 0);

  const wrongIef = "Grand Dakar";
  const wrongCom = C.GEO[wrongIef][0];
  const allowedRubric = "elem";
  const wrongIefId = ficheId(allowedRubric, "2025-2026", wrongIef, wrongCom);
  const denied = await request(`ief/${wrongIefId}`, "PUT", {
    id: wrongIefId, r: allowedRubric, an: "2025-2026", ief: wrongIef, com: wrongCom, st: "saisi",
    ...Object.fromEntries(C.F[allowedRubric].map(k => [k, 0]))
  });
  assert.equal(denied.status, 403);
  assert.equal(request.db.writes.length, 0);
});

test("custom calendar edits are limited to the assigned IEF and allowed rubrics", async () => {
  const wrongIef = "Grand Dakar";
  const wrongId = `2025-2026_elem_${C.IEF.indexOf(wrongIef)}`;
  const denied = await request(`cal/${wrongId}`, "PUT", {
    id: wrongId, an: "2025-2026", r: "elem", ief: wrongIef, date: "2026-03-01"
  });
  assert.equal(denied.status, 403);
  assert.equal(request.db.writes.length, 0);

  const id = "2025-2026_elem_0";
  const allowed = await request(`cal/${id}`, "PUT", {
    id, an: "2025-2026", r: "elem", ief: "Dakar-Plateau", date: "2026-03-01"
  });
  assert.equal(allowed.status, 200);
  assert.equal(request.db.writes.length, 1);
});

test("custom profiles cannot manage accounts or profiles", async () => {
  const response = await request("users");
  assert.equal(response.status, 403);
  const profilesResponse = await request("profiles");
  assert.equal(profilesResponse.status, 403);
});

test("administrator can create a scoped custom profile", async () => {
  request.db.user = { id: 1, email: "admin@example.sn", profil: "admin", ief: "Dakar-Plateau", custom_profile_id: null };
  const response = await request("profiles", "POST", {
    nom: "Agent temporaire", rubriques: ["elem"], lecture: false, saisie: true,
    gestion: false, calendrier: false
  });
  assert.equal(response.status, 200);
  assert.equal(request.db.writes.length, 1);
  assert.equal(request.db.writes[0].params[0], "Agent temporaire");
  assert.equal(request.db.writes[0].params[1], '["elem"]');
});

test("administrator can assign a custom profile to a user with an IEF", async () => {
  request.db.user = { id: 1, email: "admin@example.sn", profil: "admin", ief: "Dakar-Plateau", custom_profile_id: null };
  const response = await request("users", "POST", {
    prenom: "Awa", nom: "Fall", email: "awa@example.sn", ief: "Dakar-Plateau",
    telephone: "+221 77 123 45 67", password: "motdepasse1", profil: "c:5"
  });
  assert.equal(response.status, 200);
  assert.equal(request.db.writes.length, 1);
  assert.equal(request.db.writes[0].params[6], 5);
});

test("changing a user's profile invalidates their existing sessions", async () => {
  request.db.user = { id: 1, email: "admin@example.sn", profil: "admin", ief: "Dakar-Plateau", custom_profile_id: null };
  const response = await request("users/2", "PATCH", { profil: "c:5" });
  assert.equal(response.status, 200);
  assert.ok(request.db.writes.some(x => x.sql.startsWith("DELETE FROM sessions")));
});
