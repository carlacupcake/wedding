from pathlib import Path
from app import app

out_dir = Path("docs")
out_dir.mkdir(exist_ok=True)

with app.test_request_context("/"):
    (out_dir / "index.html").write_text(app.full_dispatch_request().get_data(as_text=True), encoding="utf-8")

rsvp_dir = out_dir / "rsvp"
rsvp_dir.mkdir(exist_ok=True)
with app.test_request_context("/rsvp"):
    (rsvp_dir / "index.html").write_text(app.full_dispatch_request().get_data(as_text=True), encoding="utf-8")

print("Built static site into docs/index.html and docs/rsvp/index.html")