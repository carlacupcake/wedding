# RSVP backend (Google Sheet + Google Forms + Apps Script)

Guests RSVP **on carlaandpablo.com**, in the site's own style. Behind the scenes everything
still lands in the English or Spanish Google Form and its linked Responses sheet:

1. The guest types the **RSVP code printed on their invitation insert**.
2. The site asks the Apps Script web app for that party (column "Code to Enter Site" on the
   **Guest List** tab). The script opens the party's Google Form with FormApp and returns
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

There is deliberately no lookup by name: only someone holding the invitation can open (or
edit) that party's RSVP.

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
4. **Check what guests will see.** In the Apps Script editor, put a real code into
   `debugSiteForm` and run it (approve the Forms permission if asked). The log lists that
   party's sections and questions in order. Conditional sections are marked "[only if
   answered: …]". Try one code per Form Bucket. `debugPrintSchemas` still checks the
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
| Code to Enter Site | The party's internal code (must be unique) |
| Entry field ID | Stored pre-filled link. Used as a fallback if building one fails |
| RSVP Status, Last Updated, Edit Response URL | **Written by the script** when a response arrives |
| Names | The first guest name. More names go in the columns to the right |

## Codes

- Case, spaces and dashes are ignored (`ab-12` = `AB12`), so print them however reads best.
- Each code must be unique on the Guest List.
- The site only ever receives the matched party's (non-placeholder) names and form links.
  Placeholders such as `Plus 1`, `Wife` and `Kid 1` are left blank in the pre-filled form.

## Testing

- In the editor: set a real code in `testLookup` and run it. Check the log output.
- In a browser: open `<your /exec URL>?code=AB12` (a real code). It should return JSON.
- End to end: enter a test party's code on the site, answer and send, submit the form, check the row's status
  columns, then enter the code again: your answers should be filled in, and the button says
  Update RSVP. You should now get "Update your RSVP". Delete the
  test response and clear those cells before invitations go out.
- Locally (no Google needed): `node rsvp-backend/test.js` runs the script against a fake
  copy of the sheet.
