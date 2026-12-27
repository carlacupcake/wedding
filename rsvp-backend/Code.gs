/**
 * Wedding RSVP — Apps Script bound to the "[For Automation] Wedding Planning" sheet.
 *
 * Paste this whole file over Code.gs in that sheet's Apps Script project
 * (Extensions → Apps Script). It keeps the existing Google Forms flow and adds:
 *   • Name lookup for the website: guests type their first and last name
 *     (Spanish site: primer nombre + primer apellido):
 *       GET <web app /exec URL>?first=Jane&last=Doe
 *     The "Code to Enter Site" column is still used, but only internally: it is the
 *     party's ID, written into the forms' hidden "Party Code" question so each
 *     response can be tied back to its Guest List row. Guests never see it.
 *   • The on-site RSVP form: the lookup also returns this party's questions (read from
 *     the Google Form with FormApp, following its section routing), and POSTs from the
 *     site are submitted into the Google Form — or edit the party's existing response.
 *   • A form-submit trigger that fills RSVP Status / Last Updated / Edit Response URL
 *     (for anyone who still answers in Google Forms directly).
 *
 * Guest List columns are found by their header text (row 1), so adding or moving
 * columns (e.g. the flight columns) no longer breaks anything. Guest names start in
 * the "Names" column and continue in the columns to its right. Each guest who should
 * be able to find the invitation needs a first AND last name there (run
 * checkGuestNamesForLookup() to list the ones that don't).
 *
 * One-time setup (see rsvp-backend/README.md in the website repo):
 *   1. In each Google Form: Settings → Responses → turn on "Allow response editing".
 *   2. Run installRsvpTriggers() once (or use the Wedding RSVP menu) and authorize.
 *   3. Deploy → Manage deployments → edit the web app → Version: New version → Deploy.
 */

const SHEET_NAME = "Guest List";
const NORMALIZED_TAB = "Normalized Attendees";

const FORMS = {
  English: {
    editId: "110JG65z42BZsakzk4w1mleSyThvIIpdBbv44iS4nM3A",
    viewUrl: "https://docs.google.com/forms/d/e/1FAIpQLSc5yag21NzOI8Bet1B59_FfrV-XV4ubkS9xCxDkvShbH14ouw/viewform"
  },
  Spanish: {
    editId: "1zscJIcTqj7WgZZY1zpGXYT1E1u6NCA1DQmEfoSx4q8c",
    viewUrl: "https://docs.google.com/forms/d/e/1FAIpQLSfTTunAeXVecDqK9fdfbXuu94eA_BSTXvKvQho0aNkxHSIfxA/viewform"
  }
};

// Guest List header text → what we use it for. Matching ignores case/extra spaces.
const HEADERS = {
  language: "Preferred Language",
  afterParty: "Adults Invited to After Party as well?",
  bucket: "Form Bucket",
  section: "Form Section",
  code: ["Party ID", "Code to Enter Site"],   // internal party ID (Wedding RSVP → Set Up Party IDs)
  prefilledUrl: "Entry field ID",      // pre-filled form URL
  status: "RSVP Status",
  updated: "Last Updated",
  editUrl: "Edit Response URL",
  names: "Names"                       // first name column; more names follow to the right
};
// Used when present, but the script works without them.
const OPTIONAL_HEADERS = {
  firstName: "First Name of First Person on Invitation",
  lastName: "Last Name of First Person on Invitation"
};
const PARTY_ID_HEADER = "Party ID";

const SCHEMA_CACHE_VERSION = "v2";
const STATUS_SUBMITTED = "Submitted";

/* ------------------------------------------------------------------ */
/* Name helpers (pure — also exercised by rsvp-backend/test.js)        */
/* ------------------------------------------------------------------ */

/** Lowercase, strip accents (José → jose), drop punctuation, collapse spaces. */
function normalizeName(value) {
  return String(value == null ? "" : value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Small words inside names that guests may or may not type ("de la Cruz", "van Dyke").
const NAME_PARTICLES = ["de", "del", "la", "las", "los", "y", "e", "da", "das", "do", "dos", "di", "van", "von", "der", "den", "st"];

/** Name → comparable words, without particles: "María de la Luz Pérez-Gómez" → [maria, luz, perez, gomez]. */
function nameTokens(value) {
  return normalizeName(value).split(" ").filter((t) => t && NAME_PARTICLES.indexOf(t) === -1);
}

/**
 * How well a typed first + last name matches one Guest List name (0 = no match).
 * A match needs the first word of the typed first name somewhere in the guest's
 * name, and at least one word of the typed last name among the guest's later words
 * (so "Vélez" matches "José Pablo Vélez Sánchez", and so does "Vélez Restrepo" or
 * "Pablo" + "Vélez"). The score is the number of typed words found, so typing more
 * of a name (e.g. both surnames) picks the right party when several share a name.
 */
function nameMatchScore(first, last, fullName) {
  const ft = nameTokens(first), lt = nameTokens(last), nt = nameTokens(fullName);
  if (!ft.length || !lt.length || nt.length < 2) return 0;
  // Positions of the guest's words that the typed first name / last name hit.
  const firstAt = nt.map((t, i) => (t === ft[0] ? i : -1)).filter((i) => i !== -1);
  const lastAt = nt.map((t, i) => (i > 0 && lt.indexOf(t) !== -1 ? i : -1)).filter((i) => i !== -1);
  // Need a first-name word and a different, later-in-the-list surname word.
  if (!firstAt.some((f) => lastAt.some((l) => l !== f))) return 0;
  const typed = ft.concat(lt);
  return typed.filter((t) => nt.indexOf(t) !== -1).length;
}

/** "Plus 1", "Plus 1?", "Wife", "Husband", "Guest", "Kid 2", "Child", "Acompañante"… */
function isPlaceholderName(value) {
  const n = normalizeName(value);
  if (!n) return true;
  return /^(plus ?(one|1)|1|wife|husband|partner|spouse|guest( \d+)?|kid( \d+)?|child( \d+)?|acompanante( \d+)?|invitado( \d+)?|esposa|esposo|tbd)$/.test(n);
}

/* ------------------------------------------------------------------ */
/* Guest List access                                                   */
/* ------------------------------------------------------------------ */

function guestSheet_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Missing tab "' + SHEET_NAME + '"');
  return sheet;
}

/**
 * Map of HEADERS key → 0-based column index, read from row 1. A HEADERS entry may list
 * several accepted header texts. Missing OPTIONAL_HEADERS come back as undefined.
 * allowMissing: keys that may be absent (used by setupPartyIds before it adds the column).
 */
function columnMap_(headerRow, allowMissing) {
  const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
  const index = {};
  headerRow.forEach((h, i) => { if (norm(h) && !(norm(h) in index)) index[norm(h)] = i; });
  const find = (names) => [].concat(names).map((n) => index[norm(n)]).find((i) => i !== undefined);
  const cols = {};
  Object.keys(HEADERS).forEach((key) => {
    const i = find(HEADERS[key]);
    if (i === undefined && !(allowMissing || []).includes(key)) {
      const label = [].concat(HEADERS[key])[0];
      throw new Error('Guest List is missing the "' + label + '" column' +
        (key === "code" ? ' — run Wedding RSVP → Set Up Party IDs to add it' : ""));
    }
    cols[key] = i;
  });
  Object.keys(OPTIONAL_HEADERS).forEach((key) => { cols[key] = find(OPTIONAL_HEADERS[key]); });
  return cols;
}

/** All parties on the Guest List as plain objects (rowNumber is 1-based, for writing back). */
function readParties_() {
  const data = guestSheet_().getDataRange().getValues();
  const cols = columnMap_(data[0]);
  const parties = [];
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const code = String(row[cols.code] || "").trim().toUpperCase();
    if (!code) continue;
    parties.push({
      rowNumber: r + 1,
      code: code,
      language: FORMS[String(row[cols.language] || "").trim()] ? String(row[cols.language]).trim() : "English",
      afterPartyInvited: /^\s*yes/i.test(String(row[cols.afterParty] || "")),
      bucket: Number(row[cols.bucket]),
      section: Number(row[cols.section]),
      prefilledUrl: String(row[cols.prefilledUrl] || "").trim(),
      status: String(row[cols.status] || "").trim(),
      updated: row[cols.updated],
      editUrl: String(row[cols.editUrl] || "").trim(),
      names: row.slice(cols.names).map((n) => String(n == null ? "" : n).trim()).filter(Boolean),
      firstPerson: cols.firstName === undefined || cols.lastName === undefined ? ""
        : (String(row[cols.firstName] || "").trim() + " " + String(row[cols.lastName] || "").trim()).trim()
    });
  }
  return { parties: parties, cols: cols };
}

/* ------------------------------------------------------------------ */
/* Pre-filled form URLs (unchanged logic from the original script)     */
/* ------------------------------------------------------------------ */

/**
 * Inspects a Google Form's public page and returns:
 * - codeEntryId: entry.<id> for the Party Code question in Section 1
 * - sectionEntryId: entry.<id> for the Form Bucket routing question in Section 1
 * - sectionOptionValues: map of bucket number → exact option string in Section 1
 * - sections: map of section number (1-based) → { title, subtitle, nameEntryIds: [...] }
 */
function getFormSchema_(language) {
  const cache = CacheService.getScriptCache();
  const cacheKey = "form_schema_" + SCHEMA_CACHE_VERSION + "_" + language;
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const html = UrlFetchApp.fetch(FORMS[language].viewUrl).getContentText();
  const match = html.match(/var FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
  if (!match) throw new Error("Could not parse FB_PUBLIC_LOAD_DATA_ for " + language);

  const raw = JSON.parse(match[1]);
  const items = raw[1][1] || [];

  let currentSection = 1;
  const sections = { 1: { title: raw[1][8] || "", subtitle: raw[1][0] || "", nameEntryIds: [] } };
  let codeEntryId = null;
  let sectionEntryId = null;
  const sectionOptionValues = {};

  items.forEach((item) => {
    const title = item[1] || "";
    const desc = item[2] || "";
    const type = item[3]; // 8 = page break (new section)

    if (type === 8) {
      currentSection += 1;
      sections[currentSection] = { title: title, subtitle: desc, nameEntryIds: [] };
      return;
    }

    // Question submission payload lives in item[4][0]: [publicEntryId, optionsArray, required]
    if (!item[4] || !item[4][0]) return;
    const entryId = "entry." + item[4][0][0];
    const lowerTitle = title.toLowerCase();

    if (currentSection === 1) {
      const options = item[4][0][1];
      if (options && options.length > 0) {
        sectionEntryId = entryId;
        options.forEach((opt) => {
          const val = String(opt[0]);
          const numMatch = val.match(/\d+/);
          if (numMatch) sectionOptionValues[Number(numMatch[0])] = val;
        });
      } else if (!codeEntryId) {
        codeEntryId = entryId;
      }
    } else if (lowerTitle.includes("place card") || lowerTitle.includes("nombre") || lowerTitle.includes("lugar")) {
      sections[currentSection].nameEntryIds.push(entryId);
    }
  });

  const schema = { codeEntryId, sectionEntryId, sectionOptionValues, sections };
  cache.put(cacheKey, JSON.stringify(schema), 21600);
  return schema;
}

/** Pre-filled form URL: party code, Form Bucket routing answer, and known guest names. */
function buildPrefilledUrl_(language, code, bucketNum, sectionNum, names) {
  const schema = getFormSchema_(language);
  const params = [];

  if (schema.codeEntryId) params.push(schema.codeEntryId + "=" + encodeURIComponent(code));
  if (schema.sectionEntryId && schema.sectionOptionValues[bucketNum]) {
    params.push(schema.sectionEntryId + "=" + encodeURIComponent(schema.sectionOptionValues[bucketNum]));
  }

  const sec = schema.sections[sectionNum];
  if (sec && sec.nameEntryIds.length > 0) {
    names.forEach((rawName, idx) => {
      if (idx >= sec.nameEntryIds.length) return;
      const clean = String(rawName || "").trim();
      if (!clean || isPlaceholderName(clean)) return;
      params.push(sec.nameEntryIds[idx] + "=" + encodeURIComponent(clean));
    });
  }
  return FORMS[language].viewUrl + "?usp=pp_url&" + params.join("&");
}

/** The party's form link: built fresh, or the stored column-J link if building fails. */
function formUrlFor_(party) {
  try {
    if (party.bucket && party.section) {
      return buildPrefilledUrl_(party.language, party.code, party.bucket, party.section, party.names);
    }
  } catch (err) {
    console.warn("Could not build pre-filled URL for " + party.code + ": " + err);
  }
  return party.prefilledUrl || FORMS[party.language].viewUrl;
}

/* ------------------------------------------------------------------ */
/* On-site form: read the Google Form's structure with FormApp         */
/* ------------------------------------------------------------------ */

const SITE_FORM_CACHE_VERSION = "v1";
const MAX_ANSWER_LENGTH = 2000;

/** Serialises a PageNavigationType enum ("CONTINUE", "GO_TO_PAGE", "SUBMIT", "RESTART"). */
function navName_(type) {
  return type == null ? "CONTINUE" : String(type);
}

/** Drops the "*" / "~" after-party markers used in section descriptions. */
function cleanText_(value) {
  return String(value || "").replace(/\s*[*~]+\s*$/, "").trim();
}

/**
 * The whole form as plain data (cached 6 h):
 * { pages: [{ id, title, description, items:[...], nav:{type, target} }],
 *   codeItemId, bucketItemId, bucketChoices: { <bucket number>: { value, nav } } }
 * pages[0] is the first section; each later page starts at a page break. A page's
 * `nav` is where the form goes after it (set on the *next* page break in FormApp).
 */
function siteFormStructure_(language) {
  const cache = CacheService.getScriptCache();
  const cacheKey = "site_form_" + SITE_FORM_CACHE_VERSION + "_" + language;
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const T = FormApp.ItemType;
  const form = FormApp.openById(FORMS[language].editId);
  const pages = [{ id: "start", title: form.getTitle(), description: "", items: [], nav: { type: "SUBMIT", target: null } }];
  const choiceNav = (choice) => {
    const target = choice.getGotoPage && choice.getGotoPage();
    return { type: navName_(choice.getPageNavigationType && choice.getPageNavigationType()), target: target ? String(target.getId()) : null };
  };

  form.getItems().forEach((item) => {
    const type = item.getType();
    if (type === T.PAGE_BREAK) {
      const pb = item.asPageBreakItem();
      const target = pb.getGoToPage();
      // Navigation stored on this break applies when leaving the page *before* it.
      pages[pages.length - 1].nav = { type: navName_(pb.getPageNavigationType()), target: target ? String(target.getId()) : null };
      pages.push({ id: String(item.getId()), title: item.getTitle(), description: cleanText_(item.getHelpText()), items: [],
                   nav: { type: "SUBMIT", target: null } });
      return;
    }
    const base = { id: String(item.getId()), title: item.getTitle(), help: cleanText_(item.getHelpText()) };
    let q = null;
    if (type === T.TEXT) q = Object.assign(base, { type: "text", required: item.asTextItem().isRequired() });
    else if (type === T.PARAGRAPH_TEXT) q = Object.assign(base, { type: "paragraph", required: item.asParagraphTextItem().isRequired() });
    else if (type === T.MULTIPLE_CHOICE) {
      const mc = item.asMultipleChoiceItem();
      q = Object.assign(base, { type: "choice", required: mc.isRequired(), other: mc.hasOtherOption(),
        choices: mc.getChoices().map((c) => ({ value: c.getValue(), nav: choiceNav(c) })) });
    } else if (type === T.CHECKBOX) {
      const cb = item.asCheckboxItem();
      q = Object.assign(base, { type: "checkbox", required: cb.isRequired(), other: cb.hasOtherOption(),
        choices: cb.getChoices().map((c) => ({ value: c.getValue() })) });
    } else if (type === T.LIST) {
      const li = item.asListItem();
      q = Object.assign(base, { type: "list", required: li.isRequired(),
        choices: li.getChoices().map((c) => ({ value: c.getValue(), nav: choiceNav(c) })) });
    } else if (type === T.SCALE) {
      const sc = item.asScaleItem();
      q = Object.assign(base, { type: "scale", required: sc.isRequired(), lower: sc.getLowerBound(), upper: sc.getUpperBound(),
        lowerLabel: sc.getLeftLabel(), upperLabel: sc.getRightLabel() });
    } else if (type === T.SECTION_HEADER) q = Object.assign(base, { type: "header" });
    else q = Object.assign(base, { type: "unsupported", kind: String(type) });
    pages[pages.length - 1].items.push(q);
  });

  // In the first section: the first short-answer question is the Party Code and the
  // first choice question whose options contain numbers is the Form Bucket router.
  const first = pages[0];
  const codeItem = first.items.find((q) => q.type === "text");
  const bucketItem = first.items.find((q) => (q.type === "choice" || q.type === "list") &&
    q.choices.some((c) => /\d+/.test(c.value)));
  const bucketChoices = {};
  if (bucketItem) bucketItem.choices.forEach((c) => {
    const m = c.value.match(/\d+/);
    if (m) bucketChoices[Number(m[0])] = c;
  });
  const structure = { pages, codeItemId: codeItem ? codeItem.id : null,
                      bucketItemId: bucketItem ? bucketItem.id : null, bucketChoices };
  const json = JSON.stringify(structure);
  if (json.length < 95000) cache.put(cacheKey, json, 21600);
  return structure;
}

/**
 * The sections this party sees, in order, following the form's own routing:
 * Form Bucket answer → its section → each section's "after this section" setting.
 * A choice that jumps to a different section (e.g. "No" → accommodation follow-up)
 * makes that section conditional: { showIf: { item, values:[...] } }.
 */
function partyPages_(structure, bucket) {
  const pages = structure.pages;
  const indexOf = {};
  pages.forEach((p, i) => { indexOf[p.id] = i; });
  const hidden = [structure.codeItemId, structure.bucketItemId];
  const out = [];
  const seen = {};
  const next = (i, nav) => {
    if (!nav || nav.type === "SUBMIT" || nav.type === "RESTART") return -1;
    if (nav.type === "GO_TO_PAGE" && nav.target in indexOf) return indexOf[nav.target];
    return i + 1 < pages.length ? i + 1 : -1;
  };
  const visible = (page) => Object.assign({}, page, { items: page.items.filter((q) => hidden.indexOf(q.id) === -1) });

  // Anything else in the first section besides code + bucket is shown first.
  const intro = visible(pages[0]);
  if (intro.items.some((q) => q.type !== "header")) out.push(intro);
  seen[0] = true;

  const bucketChoice = structure.bucketChoices[bucket];
  let i = bucketChoice ? next(0, bucketChoice.nav.type === "CONTINUE" ? pages[0].nav : bucketChoice.nav) : -1;
  if (!bucketChoice) throw new Error("Form Bucket " + bucket + " is not an option in the form");

  let guard = 0;
  while (i >= 0 && !seen[i] && guard++ < 60) {
    seen[i] = true;
    const page = pages[i];
    out.push(visible(page));
    // Conditional follow-up sections reached by a specific answer on this page.
    page.items.forEach((q) => {
      if (!q.choices) return;
      const groups = {};
      q.choices.forEach((c) => {
        if (c.nav && c.nav.type === "GO_TO_PAGE" && c.nav.target in indexOf) {
          (groups[c.nav.target] = groups[c.nav.target] || []).push(c.value);
        }
      });
      Object.keys(groups).forEach((target) => {
        const t = indexOf[target];
        if (seen[t]) return;
        seen[t] = true;
        out.push(Object.assign(visible(pages[t]), { showIf: { item: q.id, values: groups[target] } }));
      });
    });
    let n = next(i, page.nav);
    // If the default route lands on a conditional page we already added, skip past it.
    while (n >= 0 && seen[n] && out.some((p) => p.id === pages[n].id && p.showIf)) n = next(n, pages[n].nav);
    i = n;
  }
  return out;
}

/**
 * "Not attending" shortcut (handled by the site, so the Google Forms don't need
 * extra branching): the main-event attendance questions in the party's first
 * section — e.g. "Will you be attending the welcome dinner…" and "…the wedding
 * ceremony…", but not the after party / tornaboda. If every one of them is answered
 * "No", every question after the last one is hidden and not required.
 * Returns { items:[ids], afterItem:id } or null.
 */
function declineRule_(pages) {
  const isAttendance = (q) => (q.type === "choice" || q.type === "list" || q.type === "checkbox") &&
    /\b(attend|attending|asistir|asistira|asistiran)\b/.test(normalizeName(q.title)) &&
    !/after party|tornaboda|fiesta/.test(normalizeName(q.title)) &&
    (q.choices || []).some((c) => isNo_(c.value));
  const page = pages.find((p) => !p.showIf && p.items.some(isAttendance));
  if (!page) return null;
  const items = page.items.filter(isAttendance).map((q) => q.id);
  return { items: items, afterItem: items[items.length - 1] };
}

function isNo_(value) {
  const n = normalizeName(Array.isArray(value) ? value[0] : value);
  return n === "no" || n.indexOf("no ") === 0;
}

/** True when the party answered "No" to every main-event attendance question. */
function declined_(rule, answers) {
  return !!rule && rule.items.every((id) => {
    const a = answers[id];
    const list = Array.isArray(a) ? a : a ? [a] : [];
    return list.length > 0 && list.every(isNo_);
  });
}

/** Is this page shown, given the answers so far? */
function pageVisible_(page, answers) {
  if (!page.showIf) return true;
  const a = answers[page.showIf.item];
  return page.showIf.values.indexOf(Array.isArray(a) ? a[0] : a) !== -1;
}

/** The party's most recent response in its language's form (or null). */
function existingResponse_(language, structure, code) {
  const form = FormApp.openById(FORMS[language].editId);
  let latest = null;
  form.getResponses().forEach((r) => {
    const match = r.getItemResponses().some((ir) =>
      String(ir.getItem().getId()) === structure.codeItemId && normalizeCode(ir.getResponse()) === code);
    if (match && (!latest || r.getTimestamp() > latest.getTimestamp())) latest = r;
  });
  return latest;
}

/** Item id → previous answer (string or array), for pre-filling the on-site form. */
function answersFrom_(response) {
  const out = {};
  if (!response) return out;
  response.getItemResponses().forEach((ir) => { out[String(ir.getItem().getId())] = ir.getResponse(); });
  return out;
}

/** Place-card name questions get the invited names, in order, when there's no previous answer. */
function nameDefaults_(pages, names) {
  const out = {};
  let i = 0;
  pages.forEach((page) => page.items.forEach((q) => {
    if (q.type !== "text") return;
    const t = q.title.toLowerCase();
    if ((t.includes("place card") || t.includes("tarjeta") || t.includes("lugar")) && i < names.length) out[q.id] = names[i++];
  }));
  return out;
}

/**
 * Checks submitted answers against the party's questions.
 * Returns { clean: {itemId: value} } or { error: "invalid", fields: [itemIds] }.
 */
function validateAnswers_(pages, answers) {
  const clean = {};
  const bad = [];
  const rule = declineRule_(pages);
  const skipRest = declined_(rule, answers);
  let pastDecline = false;
  const text = (v) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, MAX_ANSWER_LENGTH);
  pages.forEach((page) => {
    if (!pageVisible_(page, answers)) return;
    page.items.forEach((q) => {
      if (pastDecline && skipRest) return;
      if (rule && q.id === rule.afterItem) pastDecline = true;
      if (q.type === "header" || q.type === "unsupported") return;
      const raw = answers[q.id];
      let value;
      if (q.type === "text" || q.type === "paragraph") {
        value = text(raw);
        if (!value) value = null;
      } else if (q.type === "choice" || q.type === "list") {
        value = text(Array.isArray(raw) ? raw[0] : raw) || null;
        if (value && !q.choices.some((c) => c.value === value) && !(q.other)) { bad.push(q.id); return; }
      } else if (q.type === "checkbox") {
        const list = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(text).filter(Boolean);
        const known = list.filter((v) => q.choices.some((c) => c.value === v));
        if (list.length - known.length > (q.other ? 1 : 0)) { bad.push(q.id); return; }
        value = list.length ? list : null;
      } else if (q.type === "scale") {
        const n = Number(raw);
        value = raw === "" || raw == null ? null : n;
        if (value !== null && !(Number.isInteger(n) && n >= q.lower && n <= q.upper)) { bad.push(q.id); return; }
      }
      if (value === null) { if (q.required) bad.push(q.id); return; }
      clean[q.id] = value;
    });
  });
  return bad.length ? { error: "invalid", fields: bad } : { clean: clean };
}

/** Writes the answers into the Google Form (editing the party's response if one exists). */
function submitToForm_(party, structure, clean) {
  const form = FormApp.openById(FORMS[party.language].editId);
  const T = FormApp.ItemType;
  const itemResponse = (id, value) => {
    const item = form.getItemById(Number(id));
    switch (item.getType()) {
      case T.TEXT: return item.asTextItem().createResponse(String(value));
      case T.PARAGRAPH_TEXT: return item.asParagraphTextItem().createResponse(String(value));
      case T.MULTIPLE_CHOICE: return item.asMultipleChoiceItem().createResponse(String(value));
      case T.CHECKBOX: return item.asCheckboxItem().createResponse(value);
      case T.LIST: return item.asListItem().createResponse(String(value));
      case T.SCALE: return item.asScaleItem().createResponse(Number(value));
      default: throw new Error("Unsupported item " + id);
    }
  };
  const fill = (response) => {
    if (structure.codeItemId) response.withItemResponse(itemResponse(structure.codeItemId, party.code));
    if (structure.bucketItemId) response.withItemResponse(itemResponse(structure.bucketItemId, structure.bucketChoices[party.bucket].value));
    Object.keys(clean).forEach((id) => response.withItemResponse(itemResponse(id, clean[id])));
    return response.submit();
  };

  const existing = existingResponse_(party.language, structure, party.code);
  if (existing) {
    try {
      return fill(form.getResponse(existing.getId()));    // edit in place
    } catch (err) {
      // If Forms refuses to edit, replace the old response instead.
      console.warn("Editing response failed (" + err + "); replacing it.");
      form.deleteResponse(existing.getId());
    }
  }
  return fill(form.createResponse());
}

/* ------------------------------------------------------------------ */
/* Web app endpoint used by carlaandpablo.com                          */
/* ------------------------------------------------------------------ */

/** Party codes (internal IDs) are compared without case, spaces or dashes ("ab-12 " → "AB12"). */
function normalizeCode(value) {
  return String(value == null ? "" : value).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function partyByCode_(code) {
  const { parties } = readParties_();
  return parties.find((p) => normalizeCode(p.code) === code) || null;
}

/** Every name the website can find this party by: the Names columns, plus the
 *  "First/Last Name of First Person on Invitation" columns when filled in. */
function lookupNames_(party) {
  const names = party.names.filter((n) => !isPlaceholderName(n));
  if (party.firstPerson && nameTokens(party.firstPerson).length >= 2) names.push(party.firstPerson);
  return names;
}

/**
 * The party a typed first + last name belongs to.
 * → { party } | { error: "missing_name" | "not_found" | "ambiguous" }
 * "ambiguous" = two or more parties match equally well; the site then asks for the
 * full last name (both surnames), which usually settles it.
 */
function findPartyByName_(first, last) {
  if (!nameTokens(first).length || !nameTokens(last).length) return { error: "missing_name" };
  const { parties } = readParties_();
  let best = 0, matches = [];
  parties.forEach((party) => {
    const score = Math.max(0, ...lookupNames_(party).map((n) => nameMatchScore(first, last, n)));
    if (!score) return;
    if (score > best) { best = score; matches = [party]; }
    else if (score === best) matches.push(party);
  });
  if (!matches.length) return { error: "not_found" };
  if (matches.length > 1) return { error: "ambiguous" };
  return { party: matches[0] };
}

function nameParams_(src) {
  src = src || {};
  return { first: String(src.first || "").slice(0, 80), last: String(src.last || "").slice(0, 80) };
}

/**
 * GET ?first=Jane&last=Doe
 * → { valid:true, submitted, names, language, afterPartyInvited, lastUpdated,
 *     formUrl, editUrl,            ← plain Google Form links (fallback)
 *     form: { pages:[...] } | null, answers: { itemId: value } }
 * → { valid:false, error:"missing_name" | "not_found" | "ambiguous" | "server_error" }
 * Only the single matched party is ever returned (never a list of possible matches),
 * and never its internal party code.
 */
function doGet(e) {
  try {
    const typed = nameParams_(e && e.parameter);
    const found = findPartyByName_(typed.first, typed.last);
    if (found.error) return jsonOut_({ valid: false, error: found.error });
    const party = found.party;
    const code = normalizeCode(party.code);

    const names = party.names.filter((n) => !isPlaceholderName(n));
    const submitted = party.status === STATUS_SUBMITTED && !!party.editUrl;
    const out = {
      valid: true,
      submitted: submitted,
      names: names,
      language: party.language,
      afterPartyInvited: party.afterPartyInvited,
      formUrl: submitted ? "" : formUrlFor_(party),
      editUrl: submitted ? party.editUrl : "",
      lastUpdated: party.updated instanceof Date ? party.updated.toISOString() : "",
      form: null,
      answers: {}
    };
    try {
      const structure = siteFormStructure_(party.language);
      const pages = partyPages_(structure, party.bucket);
      out.form = { pages: pages, decline: declineRule_(pages) };
      const previous = submitted ? answersFrom_(existingResponse_(party.language, structure, code)) : {};
      out.answers = Object.assign(nameDefaults_(pages, names), previous);
    } catch (err) {
      console.error("On-site form unavailable for " + code + ": " + err);   // site falls back to formUrl/editUrl
    }
    return jsonOut_(out);
  } catch (err) {
    console.error(err);
    return jsonOut_({ valid: false, error: "server_error" });
  }
}

/**
 * POST (Content-Type: text/plain) body: {"first":"Jane","last":"Doe","answers":{"<itemId>": "Yes", ...}}
 * The party is looked up again from the name, exactly as in doGet.
 * → { ok:true, editUrl, lastUpdated }
 * → { ok:false, error:"missing_name" | "not_found" | "ambiguous" | "invalid" | "busy" | "server_error", fields? }
 */
function doPost(e) {
  let body;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || "{}"); }
  catch (_) { return jsonOut_({ ok: false, error: "invalid" }); }

  const typed = nameParams_(body);
  if (!nameTokens(typed.first).length || !nameTokens(typed.last).length) return jsonOut_({ ok: false, error: "missing_name" });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return jsonOut_({ ok: false, error: "busy" });
  try {
    const found = findPartyByName_(typed.first, typed.last);
    if (found.error) return jsonOut_({ ok: false, error: found.error });
    const party = found.party;
    const structure = siteFormStructure_(party.language);
    const pages = partyPages_(structure, party.bucket);
    const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
    const checked = validateAnswers_(pages, answers);
    if (checked.error) return jsonOut_({ ok: false, error: checked.error, fields: checked.fields });

    const response = submitToForm_(party, structure, checked.clean);
    writeStatus_(party, response);
    return jsonOut_({ ok: true, editUrl: response.getEditResponseUrl(), lastUpdated: response.getTimestamp().toISOString() });
  } catch (err) {
    console.error(err);
    return jsonOut_({ ok: false, error: "server_error" });
  } finally {
    lock.releaseLock();
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ */
/* Form-submit trigger: mark the party as submitted + store edit link  */
/* ------------------------------------------------------------------ */

/** Installable trigger handler for both forms (fires on new responses and on edits). */
function onRsvpSubmit(e) {
  recordResponse_(e.response);
}

/** Writes Status / Last Updated / Edit Response URL onto the party's Guest List row. */
function recordResponse_(response) {
  const code = partyCodeFromResponse_(response);
  if (!code) {
    console.warn("Response " + response.getId() + " has no Party Code answer; skipped.");
    return false;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const { parties, cols } = readParties_();
    const party = parties.find((p) => normalizeCode(p.code) === normalizeCode(code));
    if (!party) {
      console.warn("Party code " + code + " from a form response is not on the Guest List.");
      return false;
    }
    writeStatus_(party, response, cols);
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** RSVP Status / Last Updated / Edit Response URL for one party (caller holds the lock). */
function writeStatus_(party, response, cols) {
  cols = cols || readParties_().cols;
  const sheet = guestSheet_();
  sheet.getRange(party.rowNumber, cols.status + 1).setValue(STATUS_SUBMITTED);
  sheet.getRange(party.rowNumber, cols.updated + 1).setValue(response.getTimestamp());
  sheet.getRange(party.rowNumber, cols.editUrl + 1).setValue(response.getEditResponseUrl());
}

/** The answer to the form's "Party Code" question (first section), upper-cased. */
function partyCodeFromResponse_(response) {
  const answers = response.getItemResponses();
  for (let i = 0; i < answers.length; i++) {
    const title = normalizeName(answers[i].getItem().getTitle());
    if (title.indexOf("party code") !== -1 || title.indexOf("codigo") !== -1) {
      return String(answers[i].getResponse() || "").trim().toUpperCase();
    }
  }
  return "";
}

/** Run once: adds the onRsvpSubmit trigger to both forms (safe to re-run). */
function installRsvpTriggers() {
  const existing = ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === "onRsvpSubmit")
    .map((t) => t.getTriggerSourceId());
  Object.keys(FORMS).forEach((language) => {
    const id = FORMS[language].editId;
    if (existing.indexOf(id) === -1) {
      ScriptApp.newTrigger("onRsvpSubmit").forForm(FormApp.openById(id)).onFormSubmit().create();
    }
  });
  toast_("RSVP triggers installed for the English and Spanish forms.");
}

/** Backfill: re-reads every existing response in both forms onto the Guest List. */
function syncExistingResponses() {
  let count = 0;
  Object.keys(FORMS).forEach((language) => {
    FormApp.openById(FORMS[language].editId).getResponses().forEach((response) => {
      if (recordResponse_(response)) count += 1;
    });
  });
  toast_("Synced " + count + " existing responses onto the Guest List.");
}

/* ------------------------------------------------------------------ */
/* Spreadsheet menu + utilities                                        */
/* ------------------------------------------------------------------ */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Wedding RSVP")
    .addItem("Set Up Party IDs", "setupPartyIds")
    .addItem("Populate Pre-Filled URLs", "populatePrefilledUrlsToColJ")
    .addItem("Install RSVP Triggers (once)", "installRsvpTriggers")
    .addItem("Sync Existing Responses", "syncExistingResponses")
    .addItem("Check All Form Buckets (log)", "debugAllBuckets")
    .addItem("Check Guest Names for Website Lookup (log)", "checkGuestNamesForLookup")
    .addItem("Clear Schema Cache", "clearFormSchemaCache")
    .addToUi();
}

function clearFormSchemaCache() {
  const keys = [];
  Object.keys(FORMS).forEach((language) => {
    keys.push("form_schema_" + SCHEMA_CACHE_VERSION + "_" + language);
    keys.push("site_form_" + SITE_FORM_CACHE_VERSION + "_" + language);
  });
  CacheService.getScriptCache().removeAll(keys);
  toast_("Cleared cached form schemas. Run this after editing either Google Form.");
}

function populatePrefilledUrlsToColJ() {
  const { parties, cols } = readParties_();
  const sheet = guestSheet_();
  parties.forEach((party) => {
    const url = party.bucket && party.section
      ? buildPrefilledUrl_(party.language, party.code, party.bucket, party.section, party.names)
      : "";
    sheet.getRange(party.rowNumber, cols.prefilledUrl + 1).setValue(url);
  });
  toast_("Populated pre-filled form URLs into the \"" + HEADERS.prefilledUrl + "\" column.");
}

/** Run from the editor to check both forms' section & entry ID mappings. */
function debugPrintSchemas() {
  clearFormSchemaCache();
  Object.keys(FORMS).forEach((language) => {
    Logger.log(language + ": " + JSON.stringify(getFormSchema_(language), null, 2));
  });
}

/**
 * Menu: Wedding RSVP → Set Up Party IDs. Safe to re-run.
 * Every party needs a unique internal ID: the site writes it into the forms' hidden
 * "Party Code" question so each response can be matched back to its row. Guests never
 * see it. This adds a "Party ID" column (just left of Names) if there isn't one, then
 * fills in any blank or duplicate IDs, reusing the old code stored in the row's
 * pre-filled link where possible so earlier responses stay linked.
 */
function setupPartyIds() {
  const sheet = guestSheet_();
  let data = sheet.getDataRange().getValues();
  let cols = columnMap_(data[0], ["code"]);
  if (cols.code === undefined) {
    sheet.insertColumnBefore(cols.names + 1);
    sheet.getRange(1, cols.names + 1).setValue(PARTY_ID_HEADER);
    data = sheet.getDataRange().getValues();
    cols = columnMap_(data[0]);
  }
  const used = {};
  const ids = [];
  let restored = 0, generated = 0, kept = 0;
  const fresh = () => {
    const L = "ABCDEFGHJKLMNPQRSTUVWXYZ", D = "23456789";   // no I/O/0/1 look-alikes
    let id;
    do {
      id = L[Math.floor(Math.random() * L.length)] + L[Math.floor(Math.random() * L.length)] +
           D[Math.floor(Math.random() * D.length)] + D[Math.floor(Math.random() * D.length)];
    } while (used[id]);
    return id;
  };
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const hasNames = row.slice(cols.names).some((v) => String(v || "").trim());
    let id = normalizeCode(row[cols.code]);
    if (id && !used[id]) { kept++; }
    else if (hasNames) {
      const old = codeFromPrefilledUrl_(String(row[cols.prefilledUrl] || ""));
      if (old && !used[old]) { id = old; restored++; }
      else { id = fresh(); generated++; }
    } else id = "";
    if (id) used[id] = true;
    ids.push([id]);
  }
  if (ids.length) sheet.getRange(2, cols.code + 1, ids.length, 1).setValues(ids);
  const msg = "Party IDs: " + kept + " kept, " + restored + " restored from the pre-filled links, " + generated + " new.";
  Logger.log(msg + (generated ? " Run \"Populate Pre-Filled URLs\" so the stored links use the new IDs." : ""));
  toast_(msg);
}

/** The Party Code inside a stored pre-filled link (the first entry.<id>= value), or "". */
function codeFromPrefilledUrl_(url) {
  const m = /[?&]entry\.\d+=([^&#]*)/.exec(url || "");
  if (!m) return "";
  let v = m[1];
  try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (_) {}
  return normalizeCode(v);
}

/** Run from the editor: logs what the website would get for a name. */
function testLookup() {
  const first = "Jane", last = "Doe"; // replace with a real guest from the Guest List
  Logger.log(doGet({ parameter: { first: first, last: last } }).getContent());
}

/**
 * Run from the editor: lists parties the website can't find (no guest with a first AND
 * last name), names shared by more than one party, and missing/duplicate Party IDs. Placeholders like
 * "Plus 1" are skipped. The results only appear in the editor's execution log.
 */
function checkGuestNamesForLookup() {
  const { parties } = readParties_();
  const seen = {};
  let problems = 0;
  const data = guestSheet_().getDataRange().getValues();
  const cols = columnMap_(data[0]);
  const ids = {};
  for (let r = 1; r < data.length; r++) {
    const hasNames = data[r].slice(cols.names).some((v) => String(v || "").trim());
    const id = normalizeCode(data[r][cols.code]);
    if (hasNames && !id) { Logger.log("Row " + (r + 1) + ": no Party ID, so this party can't RSVP on the site (run Set Up Party IDs)"); problems++; }
    if (id && ids[id]) { Logger.log("Rows " + ids[id] + " and " + (r + 1) + " have the same Party ID (run Set Up Party IDs)"); problems++; }
    if (id) ids[id] = ids[id] || r + 1;
  }
  parties.forEach((party) => {
    const real = lookupNames_(party).filter((n) => nameTokens(n).length >= 2);
    // One findable guest per party is enough (kids listed by first name only are fine).
    if (!real.length) {
      Logger.log("Row " + party.rowNumber + ": nobody in this party can be found — add a last name to one of the " +
        "Names, or fill in the First/Last Name of First Person columns");
      problems++;
    }
    real.forEach((n) => {
      const t = nameTokens(n);
      const key = t[0] + " " + t[t.length - 1];
      if (seen[key] && seen[key] !== party.rowNumber) {
        Logger.log("Rows " + seen[key] + " and " + party.rowNumber + ": \"" + n + "\" shares a first + last name with another party (they'll be asked for the full name)");
        problems++;
      }
      seen[key] = seen[key] || party.rowNumber;
    });
  });
  Logger.log(problems ? problems + " thing(s) to look at." : "Every guest can be looked up by first + last name.");
}

/**
 * Run from the editor: checks every Form Bucket in one go (one example party per bucket)
 * and logs each one's sections, questions and "not attending" shortcut. Much faster than
 * running debugSiteForm once per bucket, because each form is read only once.
 */
function debugAllBuckets() {
  clearFormSchemaCache();
  const { parties } = readParties_();
  const seen = {};
  parties.forEach((party) => {
    const key = party.language + " bucket " + party.bucket;
    if (seen[key]) return;
    seen[key] = true;
    try {
      const pages = partyPages_(siteFormStructure_(party.language), party.bucket);
      const rule = declineRule_(pages);
      Logger.log("#### " + key + " (e.g. code " + party.code + ", " + party.names.length + " names) — " +
        pages.length + " sections, " + pages.reduce((n, p) => n + p.items.length, 0) + " questions, " +
        (rule ? rule.items.length + " attendance question(s) → 'No' to all skips the rest" : "no attendance shortcut"));
      pages.forEach((p) => Logger.log("   == " + (p.title || "(untitled)") +
        (p.showIf ? "  [only if: " + p.showIf.values.join(" / ") + "]" : "") + " — " + p.items.map((q) => q.title.slice(0, 40)).join(" | ")));
    } catch (err) {
      Logger.log("!!!! " + key + ": " + err);
    }
  });
}

/** Run from the editor: logs the sections/questions the website would show for a guest. */
function debugSiteForm() {
  const first = "Jane", last = "Doe"; // replace with a real guest from the Guest List
  const found = findPartyByName_(first, last);
  if (found.error) { Logger.log(first + " " + last + ": " + found.error); return; }
  const party = found.party;
  clearFormSchemaCache();
  const pages = partyPages_(siteFormStructure_(party.language), party.bucket);
  pages.forEach((p) => {
    Logger.log("== " + (p.title || "(untitled section)") + (p.showIf ? "   [only if answered: " + p.showIf.values.join(" / ") + "]" : ""));
    p.items.forEach((q) => Logger.log("   - [" + q.type + (q.required ? ", required" : "") + "] " + q.title));
  });
}

function toast_(message) {
  try { SpreadsheetApp.getActive().toast(message); } catch (_) { console.log(message); }
}
