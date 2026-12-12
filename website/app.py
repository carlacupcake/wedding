from flask import Flask, render_template, request

app = Flask(__name__, template_folder="../pages/templates")

# Replace with your deployed Google Apps Script Web App (/exec) URL
APPS_SCRIPT_URL = "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"

# Replace with your Google Forms /formResponse endpoints
EN_FORM_ACTION = "https://docs.google.com/forms/d/e/YOUR_ENGLISH_PUBLIC_FORM_ID/formResponse"
ES_FORM_ACTION = "https://docs.google.com/forms/d/e/YOUR_SPANISH_PUBLIC_FORM_ID/formResponse"


@app.route("/")
def home():
    return render_template(
        "index.html",
        active_page="home",
        apps_script_url=APPS_SCRIPT_URL,
    )


@app.route("/rsvp")
def rsvp():
    code = request.args.get("code", "").strip().upper()
    return render_template(
        "rsvp.html",
        active_page="rsvp",
        initial_code=code,
        apps_script_url=APPS_SCRIPT_URL,
        en_form_action=EN_FORM_ACTION,
        es_form_action=ES_FORM_ACTION,
    )


if __name__ == "__main__":
    app.run(debug=True, port=5000)