# RSVP backend (Google Sheet + Google Forms + Apps Script)

Guests RSVP **on carlaandpablo.com**, in the site's own style. Behind the scenes everything
still lands in the English or Spanish Google Form and its linked Responses sheet:

1. The guest types their **first name and last name** (Spanish site: *primer nombre* and
   *primer apellido*).
2. The site asks the Apps Script web app for that party: the name is matched against the
   names on the **Guest List** tab (see "Name lookup" below). The script opens the party's Google Form with FormApp and returns
   only the sections that party would see, following the form's own routing (Form Bucket →
   section → "after this section go to…"). It also returns their previous answers if they've
   replied, or their invited names for the place-card questions if they haven't.
3. The site shows those questions. Branches such as "No → accommodation follow-up" appear
   and disappear as the guest answers.
4. On submit, the script checks the answers and submits them **into the Google Form**. A
   returning party's existing response is edited. Party Code and Form Bucket are filled in
   automatically. The Guest List row gets RSVP Status / Last Updated / Edit Response URL.

The questions come straight from the Google Forms, so editing a Form (wording, options,
new questions) changes the site too. Afterwards run **Wedding RSVP → Clear Schema Cache**,
otherwise the site keeps the old version for up to 6 hours.

If the on-site form can't be built, the site falls back to a pre-filled Google Form link.
Guests can also use the "open in Google Forms" link under the form.

Anyone who knows a guest's first and last name can open (and change) that party's RSVP.
That's the trade-off for not needing a code; the site only ever shows the one matched
party, never a list of possible matches.

`Code.gs` in this folder is the script bound to the planning sheet. The repo copy is the
master copy; paste it into Apps Script whenever it changes.

## One-time setup

1. **Turn on response editing in both forms.** Open each form, then go to Settings →
   Responses → turn on **Allow response editing**. Without this, Google can't give guests
   a link to change their answers.
2. **Replace the script.** In the planning sheet go to Extensions → Apps Script, select
   everything in `Code.gs`, and paste this folder's `Code.gs` over it. Save.
3. **Install the submit trigger.** Reload the sheet. In the new **Wedding RSVP** menu,
   choose **Install RSVP Triggers (once)** and approve the permissions it asks for
   (Sheets, Forms, and fetching the forms' public pages). After this, every new or
   edited response fills in **RSVP Status**, **Last Updated** and **Edit Response URL**
   on that party's row.
4. **Set up Party IDs.** Run **Wedding RSVP → Set Up Party IDs** (safe to re-run). If it
   reports new IDs, also run **Wedding RSVP → Populate Pre-Filled URLs** so the stored
   links match.
   **Check what guests will see.** Run **Wedding RSVP → Check Guest Names for Website
   Lookup**: it logs any guest names that can't be found (no last name, e.g. just
   "Maria") and names shared by two parties. Then put a real guest's first and last name
   into `debugSiteForm` and run it (approve the Forms permission if asked). The log lists that
   party's sections and questions in order. Conditional sections are marked "[only if
   answered: …]". **Wedding RSVP → Check All Form Buckets** checks every bucket at once. `debugPrintSchemas` still checks the
   pre-filled-link mapping used by the fallback link.
5. **Deploy the web app.** Go to Deploy → **Manage deployments**. If a web app
   deployment already exists, click ✏️ Edit, set **Version: New version**, then Deploy.
   That keeps the same `/exec` URL. If none exists, use **New deployment** → Web app,
   with **Execute as: Me** and **Who has access: Anyone**.
6. **Connect the website.** Copy the `/exec` URL into `APPS_SCRIPT_URL` in
   `website/app.py`, run `python3 build.py`, then commit and push.

Whenever you change `Code.gs` later, redo step 5 with **Edit → New version**. Choosing
**New deployment** gives you a new URL, and the site would keep calling the old one.

## Guest List columns the script uses

Columns are found by their **header text in row 1**, so you can add, remove or reorder
other columns (like the flight columns). Just don't rename these:

| Header | Used for |
| --- | --- |
| Preferred Language | `English` or `Spanish`: which form the party gets |
| Adults Invited to After Party as well? | `Yes (*)` / `No (~)` |
| Form Bucket, Form Section | Routing inside the form (unchanged from before) |
| Party ID (or the old "Code to Enter Site") | The party's internal ID. Guests never see or type it; it is written into the forms' hidden "Party Code" question so responses can be matched back to the row. **Wedding RSVP → Set Up Party IDs** adds this column if it's missing and fills in blank or duplicate IDs (reusing the old codes from the pre-filled links). Don't edit or delete it once RSVPs start arriving |
| First / Last Name of First Person on Invitation | Optional. Also searched by the website lookup |
| Entry field ID | Stored pre-filled link. Used as a fallback if building one fails |
| RSVP Status, Last Updated, Edit Response URL | **Written by the script** when a response arrives |
| Names | The first guest name. More names go in the columns to the right |

## Name lookup

- Every guest who should be able to find the invitation needs a **first and last name** in
  the Names columns ("Maria Lopez", not just "Maria"). Any one guest in the party works.
- Case, accents, hyphens and apostrophes are ignored (`jose velez-sanchez` finds
  "José Vélez Sánchez"), and so are small words like *de*, *del*, *la*.
- The typed first name can be any of the guest's given names ("Pablo" finds
  "José Pablo Vélez"), and typing one surname is enough when the guest has two.
- If two parties match equally (two "José Vélez"), the site asks for the full last name;
  typing both surnames picks the right one. Otherwise contact the guest directly.
- The site only ever receives the matched party's (non-placeholder) names and form links.
  Placeholders such as `Plus 1`, `Wife` and `Kid 1` are never matched and are left blank in
  the pre-filled form.

## Testing

- In the editor: set a real guest's name in `testLookup` and run it. Check the log output.
- In a browser: open `<your /exec URL>?first=Jane&last=Doe` (a real guest). It should return JSON.
- End to end: look up a test party by name on the site, answer and send, check the row's status
  columns, then look the name up again: your answers should be filled in, and the button says
  Update RSVP. You should now get "Update your RSVP". Delete the
  test response and clear those cells before invitations go out.
- Locally (no Google needed): `node rsvp-backend/test.js` runs the script against a fake
  copy of the sheet.
