// Local tests for rsvp-backend/Code.gs. Run: node rsvp-backend/test.js
// Loads Code.gs with tiny fakes of SpreadsheetApp, FormApp, CacheService, etc.
// The sheet mirrors the real Guest List layout (flight columns included) with made-up guests.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const HEADER = [
  "Guest of Bride or Groom", "Preferred Language", "Address", "Number of Adults in Party",
  "Number of Children in Party", "Adults Invited to After Party as well?", "Form Bucket",
  "Form Section", "Code to Enter Site", "Entry field ID", "RSVP Status", "Last Updated",
  "Edit Response URL", "First Flight", "Second Flight", "Third Flight",
  "Departure time from first airport (local time)", "Arrival time in CZM (local time)",
  "Total trip duration", "Names",
];
const party = (o) => {
  const r = HEADER.map(() => "");
  r[1] = o.lang || "English"; r[5] = o.ap ? "Yes (*)" : "No (~)";
  r[6] = o.bucket || 1; r[7] = o.section || 2; r[8] = o.code; r[9] = "https://stored/" + o.code;
  r[13] = "AA1, XXX->CZM"; // flight data must never be mistaken for a name
  return r.concat(o.names);
};
const values = [
  HEADER,
  party({ code: "AA11", names: ["Jane Doe"], ap: true }),
  party({ code: "BB22", lang: "Spanish", names: ["José Pablo Vélez Sánchez", "Plus 1?"] }),
  party({ code: "CC33", names: ["Mary O'Brien-Smith", "Wife", "Kid 1", "Kid 2"] }),
  party({ code: "DD44", names: ["Jose Velez Garcia"] }),
  party({ code: "", names: ["No Code Row"] }),
];
const writes = [];
const sheet = {
  getDataRange: () => ({ getValues: () => values.map((r) => r.slice()) }),
  getRange: (row, col) => ({ setValue: (v) => { writes.push([row, col, v]); values[row - 1][col - 1] = v; } }),
};
let fetchHtml = null; // null → UrlFetchApp throws (exercise the column-J fallback)
const cache = {};
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  SpreadsheetApp: {
    getActiveSpreadsheet: () => ({ getSheetByName: (n) => (n === "Guest List" ? sheet : null) }),
    getActive: () => ({ toast() {} }),
  },
  ContentService: {
    MimeType: { JSON: "json" },
    createTextOutput: (s) => ({ setMimeType() { return this; }, getContent: () => s }),
  },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, removeAll: (ks) => ks.forEach((k) => delete cache[k]) }) },
  UrlFetchApp: { fetch: () => { if (!fetchHtml) throw new Error("offline"); return { getContentText: () => fetchHtml }; } },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, "Code.gs"), "utf8"), sandbox);
// How each made-up party is looked up on the site (first name + last name).
const P = {
  AA11: { first: "Jane", last: "Doe" },
  BB22: { first: "José", last: "Vélez Sánchez" },
  CC33: { first: "Mary", last: "O'Brien-Smith" },
  DD44: { first: "Jose", last: "Velez Garcia" },
};
const get = (params) => JSON.parse(sandbox.doGet({ parameter: params }).getContent());

let passed = 0;
function test(name, fn) { fn(); passed += 1; console.log("ok  - " + name); }

test("normalizeName strips accents, case, punctuation", () => {
  assert.strictEqual(sandbox.normalizeName("  José  Vélez-Sánchez "), "jose velez sanchez");
});
test("placeholders from the real sheet are recognised", () => {
  ["Plus 1", "plus 1?", "Wife", "Husband", "Guest", "Kid 1", "Kid 3", "Child", "child 2"].forEach((n) =>
    assert.ok(sandbox.isPlaceholderName(n), n));
  assert.ok(!sandbox.isPlaceholderName("Kidd Smith"));
});
test("name lookup ignores case, accents and punctuation; flights not treated as names", () => {
  const r = get({ first: "  jose ", last: "VELEZ-sanchez" });
  assert.strictEqual(r.valid, true);
  assert.deepStrictEqual(r.names, ["José Pablo Vélez Sánchez"]); // "Plus 1?" placeholder dropped
  assert.strictEqual(r.language, "Spanish");
  assert.strictEqual(r.formUrl, "https://stored/BB22"); // UrlFetch offline → column J fallback
  assert.strictEqual(r.code, undefined);
});
test("placeholder guests are hidden from the response", () => {
  assert.deepStrictEqual(get(P.CC33).names, ["Mary O'Brien-Smith"]);
});
test("name matching: middle names, one or both surnames, particles", () => {
  const m = sandbox.nameMatchScore;
  assert.ok(m("José", "Vélez", "José Pablo Vélez Sánchez") > 0);
  assert.ok(m("Pablo", "Vélez", "José Pablo Vélez Sánchez") > 0);      // goes by the middle name
  assert.ok(m("Jose", "Velez Restrepo", "José Pablo Vélez Sánchez") > 0); // extra surname typed
  assert.ok(m("María", "de la Cruz", "María de la Cruz") > 0);
  assert.ok(m("Maria", "Cruz", "María de la Cruz") > 0);
  assert.strictEqual(m("Vélez", "Vélez", "Vélez Sánchez"), 0);          // same word can't be both
  assert.strictEqual(m("Jane", "Smith", "Jane Doe"), 0);
  assert.strictEqual(m("Doe", "Jane", "Jane Doe"), 0);                   // swapped
  assert.strictEqual(m("Maria", "Lopez", "Maria"), 0);                   // sheet has no last name
});
test("unknown / missing names", () => {
  assert.strictEqual(get({ first: "Nobody", last: "Here" }).error, "not_found");
  assert.strictEqual(get({ first: "Jane", last: "" }).error, "missing_name");
  assert.strictEqual(get({ first: "", last: "Doe" }).error, "missing_name");
  assert.strictEqual(get({}).error, "missing_name");
});
test("two parties sharing a name → ambiguous; the full surname picks one", () => {
  assert.strictEqual(get({ first: "José", last: "Vélez" }).error, "ambiguous");
  assert.deepStrictEqual(get({ first: "José", last: "Vélez Sánchez" }).names, ["José Pablo Vélez Sánchez"]);
  assert.deepStrictEqual(get({ first: "José", last: "Vélez García" }).names, ["Jose Velez Garcia"]);
});
test("codes can no longer be used to look up a party", () => {
  assert.strictEqual(get({ code: "AA11" }).error, "missing_name");
});
test("placeholder names never match", () => {
  assert.strictEqual(get({ first: "Plus", last: "1" }).error, "not_found");
});
test("after-party flag comes from the Yes (*) / No (~) column", () => {
  assert.strictEqual(get(P.AA11).afterPartyInvited, true);
  assert.strictEqual(get(P.DD44).afterPartyInvited, false);
});
test("pre-filled URL is built from the form schema when reachable", () => {
  // Minimal FB_PUBLIC_LOAD_DATA_: section 1 = code + bucket choice; section 2 = place-card name.
  const data = [null, ["desc", [
    [0, "Party Code", "", 0, [[111]]],
    [0, "Form Bucket", "", 2, [[222, [["Bucket 1"], ["Bucket 2"]]]]],
    [0, "Section 2", "", 8],
    [0, "Please enter your name as it will appear on the place card", "", 0, [[333]]],
  ], null, null, null, null, null, null, "Title"]];
  fetchHtml = "<script>var FB_PUBLIC_LOAD_DATA_ = " + JSON.stringify(data) + ";</script>";
  const url = get(P.AA11).formUrl;
  assert.ok(url.includes("entry.111=AA11"), url);
  assert.ok(url.includes("entry.222=Bucket%201"), url);
  assert.ok(url.includes("entry.333=Jane%20Doe"), url);
  fetchHtml = null;
});
test("form submit trigger marks the party submitted; lookup then returns the edit link", () => {
  const ts = new Date("2027-02-01T12:00:00Z");
  const response = {
    getId: () => "r1",
    getTimestamp: () => ts,
    getEditResponseUrl: () => "https://edit/r1",
    getItemResponses: () => [
      { getItem: () => ({ getTitle: () => "Party Code" }), getResponse: () => "aa11 " },
    ],
  };
  sandbox.onRsvpSubmit({ response });
  const r = get(P.AA11);
  assert.strictEqual(r.submitted, true);
  assert.strictEqual(r.editUrl, "https://edit/r1");
  assert.strictEqual(r.formUrl, "");
  assert.deepStrictEqual(writes.map((w) => w.slice(0, 2)), [[2, 11], [2, 12], [2, 13]]); // K, L, M
});
test("responses with unknown or missing codes are ignored", () => {
  const before = writes.length;
  const mk = (code) => ({ getId: () => "x", getTimestamp: () => new Date(), getEditResponseUrl: () => "",
    getItemResponses: () => (code ? [{ getItem: () => ({ getTitle: () => "Party Code" }), getResponse: () => code }] : []) });
  sandbox.onRsvpSubmit({ response: mk("NOPE") });
  sandbox.onRsvpSubmit({ response: mk("") });
  assert.strictEqual(writes.length, before);
});
test("only the matched party is returned", () => {
  const r = get(P.AA11);
  assert.ok(!JSON.stringify(r).includes("Mary"));
});


// ---- fake Google Form (FormApp) -------------------------------------------
// start: Party Code + Form Bucket ("Bucket 1" → A, "Bucket 2" → C)
// A: place card name, attending (required), accommodations ("No" → B)   then → D
// B: branch follow-up for "No"                                           then → D
// C: two place-card names                                                then → D
// D: after party                                                         then submit
function makeForm() {
  const NAV = { CONTINUE: "CONTINUE", GO_TO_PAGE: "GO_TO_PAGE", SUBMIT: "SUBMIT" };
  let nextId = 100;
  const items = [];
  const pb = (title, nav, target) => { const it = { id: nextId++, type: "PAGE_BREAK", title, help: "Section notes ~", nav, target }; items.push(it); return it; };
  const q = (type, title, extra = {}) => { const it = Object.assign({ id: nextId++, type, title, help: "", required: false, choices: [], other: false }, extra); items.push(it); return it; };
  const ch = (value, nav = NAV.CONTINUE, target = null) => ({ value, nav, target });
  const code = q("TEXT", "Party Code", { required: true });
  const bucket = q("MULTIPLE_CHOICE", "Form Bucket", { required: true });
  const A = pb("Your RSVP", NAV.CONTINUE, null);
  const nameA = q("TEXT", "Please enter your name as you would like it to appear on the place card", { required: true });
  const attendA = q("MULTIPLE_CHOICE", "Will you be attending the wedding?", { required: true, choices: [ch("Yes"), ch("No")] });
  const accomA = q("MULTIPLE_CHOICE", "Are you open to staying at the resort?", { choices: [] });
  const diet = q("CHECKBOX", "[Optional] Dietary preferences", { choices: [ch("Vegetarian"), ch("Vegan")], other: true });
  const B = pb("Accommodation follow-up", NAV.GO_TO_PAGE, null);
  const branchQ = q("MULTIPLE_CHOICE", "If not, how many nights?", { required: true, choices: [ch("1 night"), ch("2 nights")] });
  const C = pb("Your party's RSVP", NAV.GO_TO_PAGE, null);
  const nameC1 = q("TEXT", "Please enter the FIRST guest's name as they would like it to appear on the place card");
  const nameC2 = q("TEXT", "Please enter the SECOND guest's name as they would like it to appear on the place card");
  const D = pb("After party", NAV.CONTINUE, null);
  const song = q("PARAGRAPH_TEXT", "[Optional] A song request?");
  // routing
  bucket.choices = [ch("Bucket 1", NAV.GO_TO_PAGE, A), ch("Bucket 2", NAV.GO_TO_PAGE, C)];
  accomA.choices = [ch("Yes"), ch("No", NAV.GO_TO_PAGE, B)];
  B.nav = NAV.GO_TO_PAGE; B.target = D;  // leaving A → D (stored on the next break, B)
  C.nav = NAV.GO_TO_PAGE; C.target = D;  // leaving B → D
  D.nav = NAV.CONTINUE;                  // leaving C → D

  const wrapChoice = (c) => ({ getValue: () => c.value, getPageNavigationType: () => c.nav, getGotoPage: () => (c.target ? wrap(c.target) : null) });
  const typed = (it) => ({
    isRequired: () => it.required, hasOtherOption: () => it.other, getChoices: () => it.choices.map(wrapChoice),
    getPageNavigationType: () => it.nav, getGoToPage: () => (it.target ? wrap(it.target) : null),
    createResponse: (v) => ({ item: it, value: v }),
  });
  const wrap = (it) => ({
    getId: () => it.id, getType: () => it.type, getTitle: () => it.title, getHelpText: () => it.help,
    asTextItem: () => typed(it), asParagraphTextItem: () => typed(it), asMultipleChoiceItem: () => typed(it),
    asCheckboxItem: () => typed(it), asListItem: () => typed(it), asScaleItem: () => typed(it), asPageBreakItem: () => typed(it),
  });
  const responses = [];
  const makeResponse = (existing) => {
    const values = existing ? new Map(existing.values) : new Map();
    const r = {
      values, id: existing ? existing.id : "resp" + (responses.length + 1), ts: new Date(Date.now() + responses.length * 1000),
      withItemResponse(ir) { values.set(ir.item.id, ir.value); return r; },
      submit() {
        const i = responses.findIndex((x) => x.id === r.id);
        if (i >= 0) responses[i] = r; else responses.push(r);
        return r;
      },
      getId: () => r.id, getTimestamp: () => r.ts, getEditResponseUrl: () => "https://docs.google.com/forms/d/e/x/viewform?edit2=" + r.id,
      getItemResponses: () => [...values].map(([id, v]) => ({ getItem: () => wrap(items.find((x) => x.id === id)), getResponse: () => v })),
    };
    return r;
  };
  const form = {
    getTitle: () => "RSVP", getItems: () => items.map(wrap),
    getItemById: (id) => wrap(items.find((x) => x.id === id)),
    getResponses: () => responses.slice(), getResponse: (id) => makeResponse(responses.find((x) => x.id === id)),
    createResponse: () => makeResponse(null), deleteResponse: (id) => { responses.splice(responses.findIndex((x) => x.id === id), 1); },
  };
  return { form, responses, ids: { code, bucket, A, B, C, D, nameA, attendA, accomA, diet, branchQ, nameC1, nameC2, song } };
}
const fake = makeForm();
sandbox.FormApp = {
  ItemType: { TEXT: "TEXT", PARAGRAPH_TEXT: "PARAGRAPH_TEXT", MULTIPLE_CHOICE: "MULTIPLE_CHOICE", CHECKBOX: "CHECKBOX",
    LIST: "LIST", SCALE: "SCALE", PAGE_BREAK: "PAGE_BREAK", SECTION_HEADER: "SECTION_HEADER" },
  openById: () => fake.form,
};
const I = (it) => String(it.id);
const post = (body) => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(body) } }).getContent());

test("on-site form follows the bucket routing and marks branch sections conditional", () => {
  const r = get(P.DD44); // bucket 1
  const pages = r.form.pages;
  assert.deepStrictEqual(pages.map((p) => p.title), ["Your RSVP", "Accommodation follow-up", "After party"]);
  assert.deepStrictEqual(pages[1].showIf, { item: I(fake.ids.accomA), values: ["No"] });
  assert.ok(pages.every((p) => p.items.every((q) => q.title !== "Party Code" && q.title !== "Form Bucket")));
  assert.strictEqual(pages[0].description, "Section notes"); // "~" marker stripped
  assert.strictEqual(r.answers[I(fake.ids.nameA)], "Jose Velez Garcia"); // place-card name pre-filled
});
test("a two-guest bucket gets its own section, names pre-filled in order", () => {
  values[3][6] = 2; // CC33 → bucket 2
  const r = get(P.CC33);
  assert.deepStrictEqual(r.form.pages.map((p) => p.title), ["Your party's RSVP", "After party"]);
  assert.strictEqual(r.answers[I(fake.ids.nameC1)], "Mary O'Brien-Smith");
  assert.strictEqual(r.answers[I(fake.ids.nameC2)], undefined); // "Wife" placeholder left blank
});
test("submit validates required answers, choices, and conditional sections", () => {
  let r = post({ ...P.DD44, answers: {} });
  assert.strictEqual(r.error, "invalid");
  assert.ok(r.fields.includes(I(fake.ids.nameA)) && r.fields.includes(I(fake.ids.attendA)));
  r = post({ ...P.DD44, answers: { [I(fake.ids.nameA)]: "Jose", [I(fake.ids.attendA)]: "Maybe" } });
  assert.deepStrictEqual(r.fields, [I(fake.ids.attendA)]); // not one of the choices
  r = post({ ...P.DD44, answers: { [I(fake.ids.nameA)]: "Jose", [I(fake.ids.attendA)]: "Yes", [I(fake.ids.accomA)]: "No" } });
  assert.deepStrictEqual(r.fields, [I(fake.ids.branchQ)]); // follow-up now required
  assert.strictEqual(post({ first: "No", last: "One", answers: {} }).error, "not_found");
});
test("submit creates a Form response with code + bucket, then edits it in place", () => {
  const answers = { [I(fake.ids.nameA)]: "Jose V.", [I(fake.ids.attendA)]: "Yes", [I(fake.ids.accomA)]: "Yes",
    [I(fake.ids.diet)]: ["Vegan", "No shellfish"], [I(fake.ids.branchQ)]: "1 night" /* hidden → ignored */ };
  let r = post({ first: "jose", last: "velez-garcía", answers });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(fake.responses.length, 1);
  const saved = fake.responses[0].values;
  assert.strictEqual(saved.get(fake.ids.code.id), "DD44");
  assert.strictEqual(saved.get(fake.ids.bucket.id), "Bucket 1");
  assert.deepStrictEqual(Array.from(saved.get(fake.ids.diet.id)), ["Vegan", "No shellfish"]); // "Other" allowed
  assert.ok(!saved.has(fake.ids.branchQ.id));
  // Guest List row updated (DD44 is sheet row 5: K, L, M)
  assert.strictEqual(values[4][10], "Submitted");
  assert.ok(String(values[4][12]).includes("edit2=resp1"));
  // Lookup now returns previous answers; resubmitting edits the same response.
  const again = get(P.DD44);
  assert.strictEqual(again.submitted, true);
  assert.strictEqual(again.answers[I(fake.ids.attendA)], "Yes");
  r = post({ ...P.DD44, answers: Object.assign({}, answers, { [I(fake.ids.attendA)]: "No" }) });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(fake.responses.length, 1);
  assert.strictEqual(fake.responses[0].values.get(fake.ids.attendA.id), "No");
});

test("'No' to every main-event attendance question skips the rest of the form", () => {
  const r = get(P.AA11);
  assert.deepStrictEqual(r.form.decline, { items: [I(fake.ids.attendA)], afterItem: I(fake.ids.attendA) });
  const res = post({ ...P.AA11, answers: { [I(fake.ids.nameA)]: "Jane", [I(fake.ids.attendA)]: "No",
    [I(fake.ids.accomA)]: "No" /* would normally require the branch question */ } });
  assert.strictEqual(res.ok, true, JSON.stringify(res));
  const saved = fake.responses[fake.responses.length - 1].values;
  assert.strictEqual(saved.get(fake.ids.attendA.id), "No");
  assert.ok(!saved.has(fake.ids.accomA.id)); // hidden questions aren't sent to the Form
});

// ---- the current sheet layout: no ID column, first-person name columns ----------
// Mirrors the real Guest List after "Code to Enter Site" was deleted: old codes only
// survive inside the stored pre-filled links ("Entry field ID").
(function () {
  const H2 = ["Guest of Bride or Groom", "Preferred Language", "Address", "Number of Adults in Party",
    "Number of Children in Party", "Adults Invited to After Party as well?", "Form Bucket", "Form Section",
    "Entry field ID", "RSVP Status", "Last Updated", "Edit Response URL",
    "First Name of First Person on Invitation", "Last Name of First Person on Invitation", "Names"];
  const link = (code) => "https://docs.google.com/forms/d/e/x/viewform?usp=pp_url&entry.960633918=" + code + "&entry.5=Bucket+1";
  const row = (url, first, last, names) => ["", "English", "", 1, 0, "No (~)", 1, 2, url, "", "", "", first, last].concat(names);
  let grid = [
    H2,
    row(link("ab12"), "Laura", "Frías", ["Laura", "Plus 1"]),        // Names has no surname
    row(link("CD34"), "", "", ["Ann Lee"]),
    row(link("CD34"), "", "", ["Bob Ray"]),                            // duplicate old code
    row("", "", "", ["Cy Day"]),                                       // no stored link
    row("", "", "", []),                                               // empty row
  ];
  const w = Math.max(...grid.map((r) => r.length));
  grid = grid.map((r) => r.concat(Array(w - r.length).fill("")));
  const sh = {
    getDataRange: () => ({ getValues: () => grid.map((r) => r.slice()) }),
    insertColumnBefore: (c) => { grid.forEach((r) => r.splice(c - 1, 0, "")); },
    getRange: (r, c, nr, nc) => ({
      setValue: (v) => { grid[r - 1][c - 1] = v; },
      setValues: (vals) => vals.forEach((vr, i) => vr.forEach((v, j) => { grid[r - 1 + i][c - 1 + j] = v; })),
    }),
  };
  const box = Object.assign({}, sandbox, {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sh }), getActive: () => ({ toast() {} }) },
    Logger: { log() {} },
  });
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "Code.gs"), "utf8"), box);
  const look = (p) => JSON.parse(box.doGet({ parameter: p }).getContent());

  test("without an ID column, lookups fail clearly until Set Up Party IDs is run", () => {
    assert.strictEqual(look({ first: "Ann", last: "Lee" }).error, "server_error");
  });
  test("Set Up Party IDs adds the column, restores old codes, replaces duplicates", () => {
    box.setupPartyIds();
    const col = grid[0].indexOf("Party ID");
    assert.strictEqual(col, grid[0].indexOf("Names") - 1);               // just left of Names
    const ids = grid.slice(1).map((r) => r[col]);
    assert.strictEqual(ids[0], "AB12");                                  // restored from the link
    assert.strictEqual(ids[1], "CD34");
    assert.ok(/^[A-Z]{2}\d{2}$/.test(ids[2]) && ids[2] !== "CD34");        // duplicate → new ID
    assert.ok(/^[A-Z]{2}\d{2}$/.test(ids[3]));                            // no link → new ID
    assert.strictEqual(ids[4], "");                                      // empty row left alone
    const again = grid.map((r) => r.slice());
    box.setupPartyIds();                                                 // safe to re-run
    assert.deepStrictEqual(grid, again);
  });
  test("first-person name columns are used for lookup (Names has only 'Laura')", () => {
    const r = look({ first: "laura", last: "frias" });
    assert.strictEqual(r.valid, true);
    assert.deepStrictEqual(r.names, ["Laura"]);
    assert.strictEqual(look({ first: "Bob", last: "Ray" }).valid, true);
  });
})();

console.log("\n" + passed + " tests passed");
