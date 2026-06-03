"""
Authentication helpers: JWT issuance/validation, bcrypt, TOTP.
"""
import os
import hashlib
import jwt
import bcrypt
import pyotp
from datetime import datetime, timezone, timedelta

JWT_SECRET  = os.environ.get("JWT_SECRET", "zt-dev-secret-change-in-production-2024")
JWT_ALGO    = "HS256"
TOKEN_TTL   = 60  # minutes

# ── Password ───────────────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()

def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except Exception:
        return False

# ── JWT ────────────────────────────────────────────────────────────────────────

def issue_token(user_id: int, username: str, role: str,
                session_id: str, trust_score: float, mfa_verified: bool) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=TOKEN_TTL)
    payload = {
        "sub":         str(user_id),
        "username":    username,
        "role":        role,
        "session_id":  session_id,
        "trust_score": round(trust_score, 3),
        "mfa_verified": mfa_verified,
        "exp":         exp,
        "iat":         datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

def decode_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

# ── TOTP ───────────────────────────────────────────────────────────────────────

def generate_totp_secret() -> str:
    return pyotp.random_base32()

def get_totp_uri(secret: str, username: str) -> str:
    totp = pyotp.TOTP(secret)
    return totp.provisioning_uri(name=username, issuer_name="ZeroTrustDemo")

def verify_totp(secret: str, code: str) -> bool:
    try:
        totp = pyotp.TOTP(secret)
        return totp.verify(str(code).strip(), valid_window=1)
    except Exception:
        return False

# ── Device fingerprinting ──────────────────────────────────────────────────────

def device_fingerprint(request) -> str:
    """
    Create a stable device hash from user-agent + accept-language headers.
    Not perfect but sufficient for demo purposes.
    """
    ua   = request.headers.get("User-Agent", "")
    lang = request.headers.get("Accept-Language", "")
    raw  = f"{ua}|{lang}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]

def get_client_ip(request) -> str:
    xff = request.headers.get("X-Forwarded-For", "")
    if xff:
        return xff.split(",")[0].strip()
    return request.remote_addr or "unknown"
