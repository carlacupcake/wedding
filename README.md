# carlaandpablo.com

Wedding website for Carla & Pablo — June 19, 2027, Cozumel. The design comes
from `design_exploration.pptx` (slide 5 = landing page, slide 6 = welcome
pop-up, slides 7–18 = main site).

## Layout

| Path | What it is |
| --- | --- |
| `website/content/en.py` | **All English copy.** Edit text here. |
| `pages/templates/landing.html` | `/` — English / Español picker |
| `pages/templates/site.html` | `/en/`, `/es/` — the main one-page site + welcome pop-up |
| `website/static/css/site.css` | Styles (colors and fonts mapped from the deck at the top) |
| `website/static/js/site.js` | Nav, scroll fade-ins, pop-up, photo carousel |
| `website/static/js/rsvp.js` | RSVP name lookup (first + last name) + the on-site RSVP form (questions come from the Google Form) |
| `website/app.py` | Flask routes, RSVP backend URL, photo list |
| `website/build.py` | Renders everything to `website/docs/` (deployed by GitHub Actions) |
| `rsvp-backend/` | Apps Script for the wedding planning sheet (name lookup, on-site form → Google Form, submit trigger) |

## Run locally

```sh
cd website
pip install flask
python3 app.py          # http://localhost:5000
# or: python3 build.py && open docs/index.html
```

## Adding the Spanish site

Copy `website/content/en.py` to `website/content/es.py`, set `LANG = "es"`, and
translate the strings (keep the keys the same). Until `es.py` exists, `/es/`
shows the English copy and `build.py` prints a warning.

## Still to do

- RSVP: follow `rsvp-backend/README.md` (paste `Code.gs`, install the trigger, redeploy,
  set `APPS_SCRIPT_URL` in `website/app.py`). `node rsvp-backend/test.js` runs locally.
- Registry: set `STRIPE_GIFT_LINK` in `website/app.py` to the live Stripe Payment Link
  (the gift button stays hidden until then).
