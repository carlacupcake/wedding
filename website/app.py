from flask import Flask, abort, render_template

import content

app = Flask(__name__, template_folder="../pages/templates", static_folder="static")

# Replace with your deployed Google Apps Script Web App (/exec) URL -- see
# rsvp-backend/README.md. rsvp.js looks parties up here (GET ?code=...) and then
# sends guests to their pre-filled Google Form (or their edit-response link).
APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwiCwi0Cwals9TCzxHAAQJZ9HB0YD3-950rgmd2fNa3E6nL_DAMPshNoxPLZ5sZCR3e/exec"

# Replace with your Stripe Payment Link URL (Dashboard > Payment Links). It is a
# public URL, not a secret. Never put a Stripe secret key (sk_...) in this repo.
# Live Stripe Payment Link for gifts (public URL, safe to commit). Set to "" to show
# the inactive "coming soon" button instead.
STRIPE_GIFT_LINK = "https://donate.stripe.com/5kQ9AT3jP4JT6KWeIqfrW00"

# Engagement photos in carousel order (file, width, height), exported from slides 14-17.
PHOTOS = [
    ("engagement-01.jpg", 718, 1000),
    ("engagement-02.jpg", 773, 1000),
    ("engagement-03.jpg", 934, 1000),
    ("engagement-04.jpg", 1500, 1000),
    ("engagement-05.jpg", 664, 1000),
    ("engagement-06.jpg", 1362, 1000),
    ("engagement-07.jpg", 799, 1000),
    ("engagement-08.jpg", 1506, 1000),
    ("engagement-09.jpg", 763, 1000),
    ("engagement-10.jpg", 1500, 1000),
]


@app.route("/")
def landing():
    # `root` is the relative path back to the site root, so the built site works
    # both at carlaandpablo.com/ and at a GitHub Pages project URL (/wedding/).
    return render_template("landing.html", root="", t=content.load("en"))


@app.route("/<lang>/")
def site(lang):
    if lang not in content.LANGUAGES:
        abort(404)
    return render_template(
        "site.html",
        root="../",
        t=content.load(lang),
        lang=lang,
        apps_script_url=APPS_SCRIPT_URL,
        photos=PHOTOS,
        stripe_gift_link=STRIPE_GIFT_LINK,
    )


if __name__ == "__main__":
    app.run(debug=True, port=5000)
