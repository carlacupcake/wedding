/* RSVP: find the invitation by the guest's first + last name, then show that party's
   RSVP questions right here on the site, in the site's own style.

   Backend: the Apps Script web app bound to the wedding planning sheet
   (rsvp-backend/Code.gs). RSVP_CONFIG.appsScriptUrl is its /exec URL.
     GET  <url>?first=Jane&last=Doe
       → { valid:true, submitted, names:[...], lastUpdated,
           form: { pages:[{ id, title, description, showIf?, items:[...] }] } | null,
           answers: { <itemId>: value },
           formUrl, editUrl }                         ← plain Google Form links (fallback)
       → { valid:false, error:"missing_name" | "not_found" | "ambiguous" | "server_error" }
     POST <url>  (Content-Type: text/plain — avoids a CORS preflight Apps Script can't answer)
       body {"first":"Jane","last":"Doe","answers":{...}}   (the party is looked up again)
       → { ok:true, editUrl, lastUpdated } | { ok:false, error, fields? }
   The questions themselves (and their language) come from the Google Form, so editing
   the Form changes the site's form too.
*/
(function () {
  "use strict";

  var cfg = window.RSVP_CONFIG;
  var s = cfg.strings;
  var lookupForm = document.getElementById("rsvp-lookup");
  var firstInput = document.getElementById("rsvp-first");
  var lastInput = document.getElementById("rsvp-last");
  var lookupButton = lookupForm.querySelector("button");
  var statusEl = document.getElementById("rsvp-status");
  var partyEl = document.getElementById("rsvp-party");
  var STORAGE_KEY = "cp_rsvp_name";
  var configured = cfg.appsScriptUrl && cfg.appsScriptUrl.indexOf("YOUR_DEPLOYMENT_ID") === -1;
  var current = null; // { first, last, data }

  /* ---------- helpers ---------- */
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fill(template, values) {
    return template.replace(/\{(\w+)\}/g, function (_, k) { return values[k]; });
  }
  function setStatus(el, text, isError) {
    el.textContent = text;
    el.classList.toggle("error", !!isError);
  }
  function safeUrl(url) {
    return /^https:\/\/docs\.google\.com\/forms\//.test(url || "") ? url : "";
  }
  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString(cfg.lang === "es" ? "es-MX" : "en-US", { year: "numeric", month: "long", day: "numeric" });
  }
  function joinNames(names) {
    if (names.length <= 1) return names.join("");
    return names.slice(0, -1).join(", ") + (cfg.lang === "es" ? " y " : " & ") + names[names.length - 1];
  }
  function asList(v) { return Array.isArray(v) ? v : v == null || v === "" ? [] : [v]; }

  /* ---------- lookup ---------- */
  function tidy(v) { return String(v || "").replace(/\s+/g, " ").trim(); }
  function lookUp(first, last) {
    first = tidy(first); last = tidy(last);
    firstInput.value = first; lastInput.value = last;
    if (!first || !last) { setStatus(statusEl, s.error_missing_name, true); return; }
    partyEl.innerHTML = "";
    if (!configured) {
      console.warn("RSVP: APPS_SCRIPT_URL in website/app.py is still the placeholder. " +
        "Paste the Apps Script web app's /exec URL there and rebuild.");
      setStatus(statusEl, s.error, true);
      return;
    }
    setStatus(statusEl, s.looking_up);
    lookupButton.disabled = true;
    fetch(cfg.appsScriptUrl + "?first=" + encodeURIComponent(first) + "&last=" + encodeURIComponent(last))
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data.valid) { setStatus(statusEl, s["error_" + data.error] || s.error, true); return; }
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ first: first, last: last })); } catch (_) {}
        setStatus(statusEl, "");
        current = { first: first, last: last, data: data };
        if (data.form && data.form.pages && data.form.pages.length) renderForm(data);
        else renderLinkOnly(data);
      })
      .catch(function (err) { console.error(err); setStatus(statusEl, s.error, true); })
      .then(function () { lookupButton.disabled = false; });
  }

  /* ---------- fallback: link to the Google Form ---------- */
  function renderLinkOnly(data) {
    var editUrl = safeUrl(data.editUrl), formUrl = safeUrl(data.formUrl);
    var submitted = data.submitted && editUrl;
    var url = submitted ? editUrl : formUrl;
    if (!url) { setStatus(statusEl, s.error, true); return; }
    partyEl.innerHTML =
      '<div class="rsvp-card rsvp-found">' +
        "<h3>" + esc(submitted ? s.submitted_title : s.found_title) + "</h3>" +
        "<p>" + esc(fill(submitted ? s.submitted_body : s.found_body_link, { names: joinNames(data.names || []) })) + "</p>" +
        '<p class="rsvp-submit"><a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener">' +
          esc(submitted ? s.open_edit : s.open_form) + '<span class="visually-hidden"> (' + esc(s.new_tab_note) + ")</span></a></p>" +
      "</div>";
  }

  /* ---------- the on-site form ---------- */
  function fieldHtml(q, value) {
    var id = "q-" + q.id;
    var req = q.required ? ' <span class="req" aria-hidden="true">*</span>' : "";
    var help = q.help ? '<span class="q-help" id="' + id + '-help">' + esc(q.help) + "</span>" : "";
    var describedBy = q.help ? ' aria-describedby="' + id + '-help"' : "";
    var required = q.required ? " required" : "";
    var title = titleHtml(q.title, req);

    if (q.type === "header") {
      return '<div class="q q-header"><h4>' + esc(q.title) + "</h4>" + (q.help ? "<p>" + esc(q.help) + "</p>" : "") + "</div>";
    }
    if (q.type === "unsupported") {
      return '<div class="q q-unsupported"><p>' + esc(q.title) + " — " + esc(s.unsupported) + "</p></div>";
    }
    if (q.type === "text" || q.type === "paragraph") {
      var phone = q.type === "text" && isPhoneQuestion(q);
      var formPhone = phoneStrings();
      if (phone && !/country code|c[oó]digo|clave|\+1|\+52/i.test(q.title + " " + (q.help || ""))) {
        help = '<span class="q-help" id="' + id + '-help">' + esc(q.help ? q.help + " " + formPhone.hint : formPhone.hint) + "</span>";
        describedBy = ' aria-describedby="' + id + '-help"';
      }
      var control = phone
        ? '<input type="tel" inputmode="tel" autocomplete="tel" id="' + id + '" name="' + q.id + '" value="' + esc(value || "") +
          '" placeholder="' + esc(formPhone.placeholder) + '" maxlength="40"' + required + describedBy + ">"
        : q.type === "text"
        ? '<input type="text" id="' + id + '" name="' + q.id + '" value="' + esc(value || "") + '" maxlength="2000"' + required + describedBy + ">"
        : '<textarea id="' + id + '" name="' + q.id + '" rows="3" maxlength="2000"' + required + describedBy + ">" + esc(value || "") + "</textarea>";
      return '<div class="q" data-q="' + q.id + '"><label for="' + id + '" class="q-title">' + title + "</label>" + help + control + "</div>";
    }
    if (q.type === "list") {
      var opts = '<option value="">' + esc(s.choose) + "</option>" + q.choices.map(function (c) {
        return '<option value="' + esc(c.value) + '"' + (c.value === value ? " selected" : "") + ">" + esc(c.value) + "</option>";
      }).join("");
      return '<div class="q" data-q="' + q.id + '"><label for="' + id + '" class="q-title">' + title + "</label>" + help +
        '<select id="' + id + '" name="' + q.id + '"' + required + describedBy + ">" + opts + "</select></div>";
    }
    if (q.type === "choice" || q.type === "checkbox" || q.type === "scale") {
      var multi = q.type === "checkbox";
      var values = asList(value).map(String);
      var choices = q.type === "scale"
        ? range(q.lower, q.upper).map(function (n) { return { value: String(n) }; })
        : q.choices;
      var known = choices.map(function (c) { return c.value; });
      var otherValue = values.filter(function (v) { return known.indexOf(v) === -1; })[0] || "";
      var inputs = choices.map(function (c, i) {
        var checked = values.indexOf(String(c.value)) !== -1 ? " checked" : "";
        return '<label class="choice"><input type="' + (multi ? "checkbox" : "radio") + '" name="' + q.id + '" value="' +
          esc(c.value) + '" id="' + id + "-" + i + '"' + checked + "><span>" + esc(c.value) + "</span></label>";
      }).join("");
      if (q.other) {
        inputs += '<label class="choice choice-other"><input type="' + (multi ? "checkbox" : "radio") + '" name="' + q.id +
          '" value="__other__"' + (otherValue ? " checked" : "") + "><span>" + esc(s.other) + "</span>" +
          '<input type="text" class="other-text" data-other-for="' + q.id + '" value="' + esc(otherValue) + '" aria-label="' +
          esc(s.other) + '" maxlength="2000"></label>';
      }
      var scaleLabels = q.type === "scale" && (q.lowerLabel || q.upperLabel)
        ? '<span class="q-help">' + esc(q.lower + " = " + (q.lowerLabel || "") + " · " + q.upper + " = " + (q.upperLabel || "")) + "</span>" : "";
      return '<fieldset class="q" data-q="' + q.id + '"' + (q.required ? ' data-required="1"' : "") + describedBy +
        '><legend class="q-title">' + title + "</legend>" + help + scaleLabels + '<div class="choices">' + inputs + "</div></fieldset>";
    }
    return "";
  }
  /* Long Google Form titles ("To simplify logistics… Would you be willing…?") read better
     split up: each context sentence becomes its own paragraph and the actual question
     (the last sentence) stands on its own line. Short titles are left alone. */
  function splitTitle(text) {
    var t = String(text || "").trim();
    var sentences = (t.match(/[^.!?]+(?:[.!?]+["”’')\]]*|$)/g) || [t])
      .map(function (x) { return x.trim(); }).filter(Boolean);
    if (t.length < 140 || sentences.length < 2) return { lead: [], question: t };
    return { lead: sentences.slice(0, -1), question: sentences[sentences.length - 1] };
  }
  function titleHtml(text, req) {
    var parts = splitTitle(text);
    return parts.lead.map(function (p) { return '<span class="q-lead">' + esc(p) + "</span>"; }).join("") +
      '<span class="q-question">' + esc(parts.question) + req + "</span>";
  }

  // Country-code hint in the language of the Google Form the questions came from.
  function phoneStrings() {
    var byForm = s.form_phone || {};
    var formLang = current && current.data && current.data.language;
    return byForm[formLang] || byForm[cfg.lang === "es" ? "Spanish" : "English"] || { hint: "", placeholder: "" };
  }
  function isPhoneQuestion(q) { return /phone|tel[eé]fono/i.test(q.title); }
  // "+" then a country code, then at least 6 more digits (spaces, dashes, dots, brackets ok).
  function looksInternational(v) { return /^\+\d/.test(v) && v.replace(/\D/g, "").length >= 8; }

  function range(a, b) { var out = []; for (var i = a; i <= b; i++) out.push(i); return out; }

  function renderForm(data) {
    var pages = data.form.pages;
    var answers = data.answers || {};
    var submitted = !!data.submitted;
    var updated = submitted && data.lastUpdated ? formatDate(data.lastUpdated) : "";
    var fallbackUrl = safeUrl(submitted ? data.editUrl : data.formUrl);

    var html =
      '<div class="rsvp-card rsvp-found">' +
        "<h3>" + esc(submitted ? s.submitted_title : s.found_title) + "</h3>" +
        "<p>" + esc(fill(submitted ? s.submitted_body_form : s.found_body, { names: joinNames(data.names || []) })) + "</p>" +
        (updated ? '<p class="rsvp-updated">' + esc(fill(s.last_updated, { date: updated })) + "</p>" : "") +
      "</div>" +
      '<form id="rsvp-form" class="rsvp-form" novalidate>' +
        pages.map(function (page) {
          var cond = page.showIf ? ' data-show-item="' + esc(page.showIf.item) + '" data-show-values="' + esc(JSON.stringify(page.showIf.values)) + '"' : "";
          return '<section class="rsvp-page"' + cond + ">" +
            (page.title ? "<h3>" + esc(page.title) + "</h3>" : "") +
            (page.description ? '<p class="rsvp-page-desc">' + esc(page.description) + "</p>" : "") +
            page.items.map(function (q) { return fieldHtml(q, answers[q.id]); }).join("") +
          "</section>";
        }).join("") +
        '<p class="rsvp-required-note">' + esc(s.required_note) + "</p>" +
        '<p class="rsvp-submit"><button class="btn" type="submit">' + esc(submitted ? s.submit_update : s.submit) + "</button></p>" +
        '<p class="rsvp-status rsvp-form-status" id="rsvp-form-status" role="status" aria-live="polite"></p>' +
        (fallbackUrl ? '<p class="rsvp-fallback"><a href="' + esc(fallbackUrl) + '" target="_blank" rel="noopener">' + esc(s.open_google) + "</a></p>" : "") +
      "</form>";
    partyEl.innerHTML = html;

    var formEl = document.getElementById("rsvp-form");
    // "Not attending" shortcut: questions after the last main-event attendance question
    // are hidden when the party answers "No" to all of them (see declineRule_ in Code.gs).
    formEl._decline = data.form.decline || null;
    if (formEl._decline) {
      var past = false;
      Array.prototype.forEach.call(formEl.querySelectorAll(".q"), function (el) {
        if (past) el.classList.add("after-decline");
        if (el.dataset.q === formEl._decline.afterItem) past = true;
      });
    }
    formEl.addEventListener("change", function (e) {
      if (e.target.classList.contains("other-text")) return;
      applyConditions(formEl);
    });
    formEl.addEventListener("input", function (e) {
      // Typing in an "Other" box selects its option.
      if (e.target.classList.contains("other-text")) {
        var opt = formEl.querySelector('input[name="' + cssEscape(e.target.dataset.otherFor) + '"][value="__other__"]');
        if (opt && !opt.checked && e.target.value) { opt.checked = true; applyConditions(formEl); }
      }
      var q = e.target.closest(".q");
      if (q) q.classList.remove("invalid");
    });
    formEl.addEventListener("submit", function (e) { e.preventDefault(); submit(formEl, pages); });
    applyConditions(formEl);
    partyEl.querySelector(".rsvp-found").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cssEscape(v) { return window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/"/g, '\\"'); }

  function valueOf(formEl, q) {
    if (q.type === "text" || q.type === "paragraph" || q.type === "list") {
      var el = formEl.querySelector('[name="' + cssEscape(q.id) + '"]');
      return el ? el.value.trim() : "";
    }
    if (q.type === "choice" || q.type === "checkbox" || q.type === "scale") {
      var picked = Array.prototype.map.call(
        formEl.querySelectorAll('input[name="' + cssEscape(q.id) + '"]:checked'), function (el) { return el.value; });
      picked = picked.map(function (v) {
        if (v !== "__other__") return v;
        var other = formEl.querySelector('.other-text[data-other-for="' + cssEscape(q.id) + '"]');
        return other ? other.value.trim() : "";
      }).filter(Boolean);
      return q.type === "checkbox" ? picked : picked[0] || "";
    }
    return "";
  }

  function pickedValues(formEl, item) {
    return Array.prototype.map.call(
      formEl.querySelectorAll('[name="' + cssEscape(item) + '"]:checked, select[name="' + cssEscape(item) + '"]'),
      function (el) { return el.value; }).filter(Boolean);
  }
  function isNo(v) { var n = String(v).trim().toLowerCase(); return n === "no" || n.indexOf("no ") === 0 || n.indexOf("no,") === 0; }

  function applyConditions(formEl) {
    var rule = formEl._decline;
    var declined = !!rule && rule.items.every(function (id) {
      var picked = pickedValues(formEl, id);
      return picked.length > 0 && picked.every(isNo);
    });
    Array.prototype.forEach.call(formEl.querySelectorAll(".q.after-decline"), function (el) { el.hidden = declined; });
    Array.prototype.forEach.call(formEl.querySelectorAll(".rsvp-page"), function (pageEl) {
      var hidden = false;
      if (pageEl.dataset.showItem) {
        var values = JSON.parse(pageEl.dataset.showValues);
        hidden = !pickedValues(formEl, pageEl.dataset.showItem).some(function (v) { return values.indexOf(v) !== -1; });
      }
      var qs = pageEl.querySelectorAll(".q");
      var allSkipped = declined && qs.length > 0 && Array.prototype.every.call(qs, function (el) { return el.hidden; });
      pageEl.hidden = hidden || allSkipped;
    });
  }

  function collect(formEl, pages) {
    var answers = {}, missing = [], badPhone = [];
    pages.forEach(function (page, i) {
      var pageEl = formEl.querySelectorAll(".rsvp-page")[i];
      if (pageEl.hidden) return;
      page.items.forEach(function (q) {
        if (q.type === "header" || q.type === "unsupported") return;
        var qEl = formEl.querySelector('.q[data-q="' + cssEscape(q.id) + '"]');
        if (qEl && qEl.hidden) return; // skipped by the "not attending" shortcut
        var v = valueOf(formEl, q);
        var empty = Array.isArray(v) ? !v.length : !v;
        if (empty) { if (q.required) missing.push(q.id); return; }
        if (q.type === "text" && isPhoneQuestion(q) && !looksInternational(v)) badPhone.push(q.id);
        answers[q.id] = v;
      });
    });
    return { answers: answers, missing: missing, badPhone: badPhone };
  }

  function markInvalid(formEl, ids) {
    Array.prototype.forEach.call(formEl.querySelectorAll(".q.invalid"), function (el) { el.classList.remove("invalid"); });
    ids.forEach(function (id) {
      var el = formEl.querySelector('.q[data-q="' + cssEscape(id) + '"]');
      if (el) el.classList.add("invalid");
    });
    var first = formEl.querySelector(".q.invalid");
    if (first) {
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      var focusable = first.querySelector("input, select, textarea");
      if (focusable) focusable.focus({ preventScroll: true });
    }
  }

  function submit(formEl, pages) {
    var status = document.getElementById("rsvp-form-status");
    var button = formEl.querySelector('button[type="submit"]');
    var result = collect(formEl, pages);
    if (result.missing.length) {
      markInvalid(formEl, result.missing);
      setStatus(status, s.missing_required, true);
      return;
    }
    if (result.badPhone.length) {
      markInvalid(formEl, result.badPhone);
      setStatus(status, s.phone_invalid, true);
      return;
    }
    markInvalid(formEl, []);
    button.disabled = true;
    setStatus(status, s.sending);
    fetch(cfg.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ first: current.first, last: current.last, answers: result.answers })
    })
      .then(function (res) { return res.json(); })
      .then(function (r) {
        if (!r.ok) {
          if (r.fields) markInvalid(formEl, r.fields);
          setStatus(status, s["error_" + r.error] || s.error_submit, true);
          return;
        }
        var wasUpdate = current.data.submitted;
        current.data.submitted = true;
        current.data.editUrl = r.editUrl;
        setStatus(status, wasUpdate ? s.thanks_updated : s.thanks);
        button.textContent = s.submit_update;
        var card = partyEl.querySelector(".rsvp-found");
        card.innerHTML = "<h3>" + esc(s.thanks_title) + "</h3><p>" + esc(wasUpdate ? s.thanks_updated : s.thanks) + "</p>";
        card.scrollIntoView({ behavior: "smooth", block: "start" });
      })
      .catch(function (err) { console.error(err); setStatus(status, s.error_submit, true); })
      .then(function () { button.disabled = false; });
  }

  lookupForm.addEventListener("submit", function (e) {
    e.preventDefault();
    lookUp(firstInput.value, lastInput.value);
  });

  // Pre-fill the name a returning guest used last time on this device (handy for updates).
  try {
    localStorage.removeItem("cp_rsvp_code");   // from the old code-based lookup
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && !firstInput.value && !lastInput.value) {
      firstInput.value = saved.first || "";
      lastInput.value = saved.last || "";
    }
  } catch (_) {}
})();
