"""
Zero Trust Access Control System — Flask API
"""
import logging
from datetime import datetime, timezone, timedelta
from functools import wraps

from flask import Flask, jsonify, request
from flask_cors import CORS

import database as db
import auth as authlib
import risk

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# ── Middleware helpers ──────────────────────────────────────────────────────────

def get_token() -> str | None:
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return header[7:]
    return None

def require_auth(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        token = get_token()
        if not token:
            return jsonify({"error": "Missing token"}), 401
        payload = authlib.decode_token(token)
        if not payload:
            return jsonify({"error": "Invalid or expired token"}), 401
        request.user_payload = payload
        return f(*args, **kwargs)
    return wrapper

def require_admin(f):
    @wraps(f)
    @require_auth
    def wrapper(*args, **kwargs):
        if request.user_payload.get("role") != "admin":
            return jsonify({"error": "Admin access required"}), 403
        return f(*args, **kwargs)
    return wrapper

# ── Auth routes ────────────────────────────────────────────────────────────────

@app.post("/api/auth/register")
def register():
    data = request.get_json() or {}
    username = data.get("username", "").strip()
    email    = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not username or not email or not password:
        return jsonify({"error": "username, email and password are required"}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400
    if db.get_user_by_username(username):
        return jsonify({"error": "Username already taken"}), 409

    try:
        pw_hash = authlib.hash_password(password)
        user = db.create_user(username, email, pw_hash)
        db.write_audit(user["id"], username, "REGISTER",
                       ip_addr=authlib.get_client_ip(request))
        return jsonify({"message": "Account created. Please log in."}), 201
    except Exception as e:
        logger.error(f"Register error: {e}")
        return jsonify({"error": "Registration failed — username or email may already exist"}), 409


@app.post("/api/auth/login")
def login():
    data = request.get_json() or {}
    username = data.get("username", "").strip()
    password = data.get("password", "")

    user = db.get_user_by_username(username)
    if not user or not authlib.verify_password(password, user["password_hash"]):
        return jsonify({"error": "Invalid username or password"}), 401

    ip     = authlib.get_client_ip(request)
    device = authlib.device_fingerprint(request)
    ua     = request.headers.get("User-Agent", "")[:200]
    expires = (datetime.now(timezone.utc) + timedelta(hours=8)).isoformat()

    # Compute initial trust (mfa_verified=False at this point)
    temp_session = {"mfa_verified": False, "device_hash": device}
    trust_score, _ = risk.calculate_trust(user, temp_session)

    session_id = db.create_session(user["id"], device, ip, ua, trust_score, expires)

    db.write_audit(user["id"], username, "LOGIN",
                   ip_addr=ip, trust_score=trust_score, decision="ALLOW")

    # Issue initial token (mfa_verified=False)
    token = authlib.issue_token(
        user["id"], username, user["user_role"],
        session_id, trust_score, mfa_verified=False
    )

    return jsonify({
        "token":       token,
        "session_id":  session_id,
        "mfa_enabled": bool(user["mfa_enabled"]),
        "trust_score": trust_score,
        "username":    username,
        "role":        user["user_role"],
    })


@app.post("/api/auth/verify-mfa")
@require_auth
def verify_mfa():
    data = request.get_json() or {}
    code = data.get("code", "")
    payload = request.user_payload

    user = db.get_user_by_id(int(payload["sub"]))
    if not user or not user.get("totp_secret"):
        return jsonify({"error": "MFA not configured"}), 400

    if not authlib.verify_totp(user["totp_secret"], code):
        db.write_audit(user["id"], user["username"], "MFA_FAIL",
                       ip_addr=authlib.get_client_ip(request), decision="DENY",
                       reason="Invalid TOTP code")
        return jsonify({"error": "Invalid authenticator code"}), 401

    session_id = payload["session_id"]
    db.mark_mfa_verified(session_id)

    # Recalculate trust with MFA verified
    session = db.get_session(session_id) or {}
    session["mfa_verified"] = True
    trust_score, factors = risk.calculate_trust(user, session)

    # Issue upgraded token
    token = authlib.issue_token(
        user["id"], user["username"], user["user_role"],
        session_id, trust_score, mfa_verified=True
    )

    db.write_audit(user["id"], user["username"], "MFA_SUCCESS",
                   ip_addr=authlib.get_client_ip(request),
                   trust_score=trust_score, decision="ALLOW")

    return jsonify({
        "token":       token,
        "trust_score": trust_score,
        "trust_label": risk.trust_label(trust_score),
        "factors":     factors,
    })


@app.get("/api/auth/totp/setup")
@require_auth
def totp_setup():
    payload = request.user_payload
    user = db.get_user_by_id(int(payload["sub"]))
    if not user:
        return jsonify({"error": "User not found"}), 404

    secret = user.get("totp_secret") or authlib.generate_totp_secret()
    if not user.get("totp_secret"):
        db.update_totp(user["id"], secret)

    uri = authlib.get_totp_uri(secret, user["username"])
    return jsonify({"uri": uri, "secret": secret})


@app.post("/api/auth/totp/enable")
@require_auth
def totp_enable():
    data = request.get_json() or {}
    code = data.get("code", "")
    payload = request.user_payload

    user = db.get_user_by_id(int(payload["sub"]))
    if not user or not user.get("totp_secret"):
        return jsonify({"error": "TOTP secret not generated yet"}), 400

    if not authlib.verify_totp(user["totp_secret"], code):
        return jsonify({"error": "Invalid code — check your authenticator app"}), 401

    db.enable_mfa(user["id"])
    db.mark_mfa_verified(payload["session_id"])

    # Recalculate trust
    session = db.get_session(payload["session_id"]) or {}
    session["mfa_verified"] = True
    user["mfa_enabled"] = True
    trust_score, factors = risk.calculate_trust(user, session)

    token = authlib.issue_token(
        user["id"], user["username"], user["user_role"],
        payload["session_id"], trust_score, mfa_verified=True
    )

    return jsonify({
        "message":     "MFA enabled successfully",
        "token":       token,
        "trust_score": trust_score,
        "factors":     factors,
    })


@app.post("/api/auth/logout")
@require_auth
def logout():
    payload = request.user_payload
    db.deactivate_session(payload["session_id"])
    db.write_audit(int(payload["sub"]), payload["username"], "LOGOUT",
                   ip_addr=authlib.get_client_ip(request))
    return jsonify({"message": "Logged out"})


@app.get("/api/auth/me")
@require_auth
def me():
    payload = request.user_payload
    user = db.get_user_by_id(int(payload["sub"]))
    session = db.get_session(payload["session_id"]) or {}
    trust_score, factors = risk.calculate_trust(user, session)

    return jsonify({
        "user_id":     user["id"],
        "username":    user["username"],
        "email":       user["email"],
        "role":        user["user_role"],
        "mfa_enabled": bool(user["mfa_enabled"]),
        "trust_score": trust_score,
        "trust_label": risk.trust_label(trust_score),
        "trust_color": risk.trust_color(trust_score),
        "factors":     factors,
        "session_id":  payload["session_id"],
        "mfa_verified": bool(payload.get("mfa_verified")),
    })


# ── Resource access routes ─────────────────────────────────────────────────────

@app.get("/api/resources")
@require_auth
def list_resources():
    resources = db.get_all_resources()
    payload = request.user_payload
    user = db.get_user_by_id(int(payload["sub"]))
    session = db.get_session(payload["session_id"]) or {}
    session["mfa_verified"] = payload.get("mfa_verified", False)
    trust_score, _ = risk.calculate_trust(user, session)

    result = []
    for r in resources:
        decision = risk.evaluate_access(user, session, r)
        result.append({
            "resource_id":      r["resource_id"],
            "resource_name":    r["resource_name"],
            "description":      r["description"],
            "sensitivity":      r["sensitivity"],
            "policy_name":      r.get("policy_name"),
            "min_trust_score":  r.get("min_trust_score"),
            "require_mfa":      bool(r.get("require_mfa")),
            "decision":         decision["decision"],
            "denial_reason":    decision.get("reason") if decision["decision"] == "DENY" else None,
        })
    return jsonify({"resources": result, "trust_score": trust_score})


@app.get("/api/resources/<int:resource_id>")
@require_auth
def access_resource(resource_id):
    payload = request.user_payload
    user    = db.get_user_by_id(int(payload["sub"]))
    session = db.get_session(payload["session_id"]) or {}
    session["mfa_verified"] = payload.get("mfa_verified", False)

    resources = db.get_all_resources()
    resource  = next((r for r in resources if r["resource_id"] == resource_id), None)
    if not resource:
        return jsonify({"error": "Resource not found"}), 404

    result = risk.evaluate_access(user, session, resource)
    ip = authlib.get_client_ip(request)

    db.write_audit(
        user["id"], user["username"], "RESOURCE_ACCESS",
        resource_name=resource["resource_name"],
        ip_addr=ip,
        trust_score=result["trust_score"],
        decision=result["decision"],
        reason=result.get("reason"),
    )

    return jsonify({
        "resource_name": resource["resource_name"],
        "sensitivity":   resource["sensitivity"],
        **result,
    })


# ── Admin routes ───────────────────────────────────────────────────────────────

@app.get("/api/admin/sessions")
@require_admin
def admin_sessions():
    return jsonify(db.get_active_sessions())

@app.get("/api/admin/audit")
@require_admin
def admin_audit():
    return jsonify(db.get_audit_log())

@app.get("/api/admin/policies")
@require_admin
def admin_policies():
    return jsonify(db.get_policies())

@app.post("/api/admin/policies/<int:policy_id>")
@require_admin
def update_policy(policy_id):
    data = request.get_json() or {}
    min_trust  = float(data.get("min_trust_score", 0.5))
    req_mfa    = int(data.get("require_mfa", 1))
    db.update_policy(policy_id, min_trust, req_mfa)
    return jsonify({"message": "Policy updated"})


# ── Health ─────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return jsonify({"status": "ok"})

# ── Startup ────────────────────────────────────────────────────────────────────

db.init_db()
logger.info("Database initialized")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5002, debug=False)
