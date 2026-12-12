const { appsScriptUrl, enFormAction, esFormAction } = window.RSVP_CONFIG;
const codeForm = document.getElementById("code-lookup-form");
const codeInput = document.getElementById("rsvp-code-input");
const statusEl = document.getElementById("lookup-status");
const containerEl = document.getElementById("rsvp-dynamic-container");

async function fetchParty(code) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return;

  statusEl.textContent = "Looking up your invitation...";
  containerEl.innerHTML = "";

  try {
    const res = await fetch(`${appsScriptUrl}?code=${encodeURIComponent(cleanCode)}`);
    const data = await res.json();

    if (!data.valid) {
      statusEl.textContent = "We couldn't find that code. Please double-check your invitation.";
      return;
    }

    localStorage.setItem("wedding_rsvp_party", JSON.stringify({ code: cleanCode, ...data }));
    statusEl.textContent = `Invitation found for ${data.names.join(", ") || cleanCode} (${data.language}).`;

    if (data.submitted && data.editUrl) {
      containerEl.innerHTML = `
        <div class="card">
          <h3>RSVP Already Submitted</h3>
          <p>We already have an RSVP recorded for your party.</p>
          <a class="btn" href="${data.editUrl}" target="_blank" rel="noopener">Edit Existing Response</a>
        </div>
      `;
      return;
    }

    renderPartyForm(cleanCode, data);
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Error connecting to RSVP service. Please try again.";
  }
}

function renderPartyForm(code, party) {
  const isSpanish = (party.language || "").toLowerCase().startsWith("es");
  const actionUrl = isSpanish ? esFormAction : enFormAction;
  const totalSlots = Math.max(party.names.length, 1);

  const attendeeBlocks = Array.from({ length: totalSlots }, (_, idx) => {
    const existingName = party.names[idx] || "";
    const isPlaceholder = /^(plus 1|kid \d+|child \d+|guest)$/i.test(existingName.trim());
    const prefillValue = isPlaceholder ? "" : existingName;

    return `
      <div class="card" style="margin-top: 12px;">
        <h3>${isSpanish ? `Invitado ${idx + 1}` : `Guest ${idx + 1}`}</h3>
        <label style="display: block; margin-bottom: 10px;">
          ${isSpanish ? "Nombre para tarjeta / lugar" : "Place card / preferred name"}<br />
          <input
            type="text"
            name="guest_${idx}_name"
            value="${prefillValue.replace(/"/g, "&quot;")}"
            required
            style="width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; margin-top: 4px;"
          />
        </label>
        <label style="display: block; margin-bottom: 10px;">
          ${isSpanish ? "¿Asistirá?" : "Attending?"}<br />
          <select name="guest_${idx}_attending" style="padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; margin-top: 4px;">
            <option value="Yes">${isSpanish ? "Sí" : "Yes"}</option>
            <option value="No">${isSpanish ? "No" : "No"}</option>
          </select>
        </label>
        <label style="display: block;">
          ${isSpanish ? "Preferencia / restricciones alimentarias" : "Dietary preference / allergies"}<br />
          <input
            type="text"
            name="guest_${idx}_diet"
            placeholder="${isSpanish ? "Ej. Vegetariano, sin gluten, ninguna" : "e.g. Vegetarian, gluten-free, none"}"
            style="width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; margin-top: 4px;"
          />
        </label>
      </div>
    `;
  }).join("");

  const afterPartyHtml = party.afterPartyInvited
    ? `
      <div class="card" style="margin-top: 12px;">
        <h3>${isSpanish ? "Tornaboda / After Party" : "After Party / Tornaboda"}</h3>
        <label style="display: block;">
          ${isSpanish ? "¿Asistirán a la tornaboda?" : "Will your party join the after party?"}<br />
          <select name="after_party" style="padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; margin-top: 4px;">
            <option value="Yes">${isSpanish ? "Sí" : "Yes"}</option>
            <option value="No">${isSpanish ? "No" : "No"}</option>
            <option value="Maybe">${isSpanish ? "Tal vez" : "Maybe"}</option>
          </select>
        </label>
      </div>
    `
    : "";

  containerEl.innerHTML = `
    <form id="custom-rsvp-form" action="${actionUrl}" method="POST" target="hidden_form_iframe">
      ${attendeeBlocks}
      ${afterPartyHtml}
      <div style="margin-top: 20px;">
        <button class="btn" type="submit">${isSpanish ? "Enviar RSVP" : "Submit RSVP"}</button>
      </div>
    </form>
    <iframe name="hidden_form_iframe" style="display: none;"></iframe>
  `;

  // Wire exact Google Form entry.<id> names once you map each question's entry ID
  // e.g. append hidden inputs with name="entry.XXXXXXXXX" before submitting.
  document.getElementById("custom-rsvp-form").addEventListener("submit", () => {
    statusEl.textContent = isSpanish
      ? "¡Gracias! Tu RSVP ha sido enviado."
      : "Thank you! Your RSVP has been submitted.";
  });
}

codeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  fetchParty(codeInput.value);
});

if (codeInput.value.trim()) {
  fetchParty(codeInput.value);
} else {
  const saved = localStorage.getItem("wedding_rsvp_party");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.code) {
        codeInput.value = parsed.code;
      }
    } catch (_) {}
  }
}