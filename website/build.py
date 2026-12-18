"""Render the Flask site to static files in docs/ for GitHub Pages."""
import shutil
from pathlib import Path

import content
from app import app

out_dir = Path(__file__).parent / "docs"
shutil.rmtree(out_dir, ignore_errors=True)
out_dir.mkdir()

pages = {"/": out_dir / "index.html"}
pages.update({f"/{lang}/": out_dir / lang / "index.html" for lang in content.LANGUAGES})

client = app.test_client()
for url, path in pages.items():
    response = client.get(url)
    if response.status_code != 200:
        raise SystemExit(f"{url} returned {response.status_code}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(response.data)
    print(f"Built {path.relative_to(out_dir.parent)}")

shutil.copytree(Path(app.static_folder), out_dir / "static")
print("Copied static/ into docs/static/")
