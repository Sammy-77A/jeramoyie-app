"""Create the Jeramoyie web service on Render from the GitHub repo.

Reads the Render API key from ../portfolio/repo/.env and the database URL from
.env.neon. Prints only non-secret identifiers.
"""
import json
import pathlib
import secrets
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
RENDER_ENV = ROOT.parent / "portfolio" / "repo" / ".env"
NEON_ENV = ROOT / ".env.neon"
API = "https://api.render.com/v1"


def load(path):
    out = {}
    if not path.exists():
        return out
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            out.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    return out


env = load(RENDER_ENV)
neon = load(NEON_ENV)
key = env.get("RENDER_API_KEY")
db_url = neon.get("DATABASE_URL")
if not key or not db_url:
    sys.exit("missing RENDER_API_KEY (portfolio .env) or DATABASE_URL (.env.neon)")


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        API + path,
        data=data,
        method=method,
        headers={
            "Authorization": "Bearer " + key,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> {e.code}: {e.read().decode()[:500]}")


owners = call("GET", "/owners")
owner_id = owners[0]["owner"]["id"]
services = [row["service"] for row in call("GET", "/services?limit=100")]
existing = next((s for s in services if s["name"] == "jeramoyie"), None)
if existing:
    print("service already exists:", existing["id"])
    sys.exit(0)

session_secret = secrets.token_urlsafe(48)

payload = {
    "type": "web_service",
    "name": "jeramoyie",
    "ownerId": owner_id,
    "repo": "https://github.com/Sammy-77A/jeramoyie-app",
    "branch": "main",
    "autoDeploy": "yes",
    "envVars": [
        {"key": "NODE_ENV", "value": "production"},
        {"key": "DATABASE_URL", "value": db_url},
        {"key": "SESSION_SECRET", "value": session_secret},
        {"key": "MPESA_ENV", "value": "sandbox"},
        {"key": "MPESA_REG_FEE", "value": "200"},
        {"key": "MAIL_FROM", "value": "Jeramoyie <no-reply@jeramoyie.co.ke>"},
        {"key": "APP_URL", "value": "https://jeramoyie.onrender.com"},
    ],
    "serviceDetails": {
        "env": "node",
        "plan": "free",
        "region": "frankfurt",
        "healthCheckPath": "/api/health",
        "envSpecificDetails": {
            "buildCommand": "npm ci && npm run build",
            "startCommand": "npm start",
        },
    },
}

created = call("POST", "/services", payload)
service = created.get("service", created)
print("service:", service["id"])
print("url:", (service.get("serviceDetails") or {}).get("url"))

# keep the generated secret next to the (gitignored) neon config for reference
with (ROOT / ".env.neon").open("a", encoding="utf-8") as f:
    f.write(f'\nSESSION_SECRET="{session_secret}"\n')
print("session secret stored in .env.neon (Render has its own copy)")
