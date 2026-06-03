"""
Zero Trust Risk / Trust Score Engine.

Trust score runs from 0.0 (no trust) to 1.0 (full trust).
Every request is evaluated independently — never trust, always verify.
"""
from datetime import datetime, timezone
import database as db


TRUST_FACTORS = {
    "mfa_verified":       +0.30,  # bonus: MFA was verified this session
    "known_device":       +0.15,  # bonus: device seen before
    "business_hours":     +0.10,  # bonus: request in 8am-8pm window
    "mfa_enabled":        +0.10,  # bonus: user has MFA configured
    "single_session":     +0.05,  # bonus: only one active session
}

TRUST_PENALTIES = {
    "no_mfa":             -0.30,  # user has no MFA set up
    "unverified_mfa":     -0.15,  # MFA set up but not verified this session
    "unknown_device":     -0.15,  # never seen this device before
    "off_hours":          -0.10,  # outside 8am-8pm
    "multiple_sessions":  -0.10,  # more than 2 active sessions
}

BASE_SCORE = 0.60  # starting point before factors applied


def calculate_trust(user: dict, session: dict, request=None) -> tuple[float, list[str]]:
    """
    Calculate trust score for a given user + session.
    Returns (score, list_of_applied_factors).
    """
    score = BASE_SCORE
    factors = []
    now_hour = datetime.now(timezone.utc).hour

    # MFA factors
    if session.get("mfa_verified"):
        score += TRUST_FACTORS["mfa_verified"]
        factors.append("MFA verified this session (+0.30)")
    elif user.get("mfa_enabled"):
        score += TRUST_PENALTIES["unverified_mfa"]
        factors.append("MFA enabled but not verified (-0.15)")
    else:
        score += TRUST_PENALTIES["no_mfa"]
        factors.append("No MFA configured (-0.30)")

    # MFA enabled bonus (stacks with verification)
    if user.get("mfa_enabled"):
        score += TRUST_FACTORS["mfa_enabled"]
        factors.append("MFA configured on account (+0.10)")

    # Device familiarity
    user_id = user["id"]
    device_hash = session.get("device_hash", "")
    if db.is_known_device(user_id, device_hash):
        score += TRUST_FACTORS["known_device"]
        factors.append("Known device (+0.15)")
    else:
        score += TRUST_PENALTIES["unknown_device"]
        factors.append("Unrecognized device (-0.15)")

    # Time-of-day
    if 8 <= now_hour <= 20:
        score += TRUST_FACTORS["business_hours"]
        factors.append("Business hours request (+0.10)")
    else:
        score += TRUST_PENALTIES["off_hours"]
        factors.append("Outside business hours (-0.10)")

    # Session velocity
    session_count = db.count_user_sessions(user_id)
    if session_count <= 1:
        score += TRUST_FACTORS["single_session"]
        factors.append("Single active session (+0.05)")
    elif session_count > 2:
        score += TRUST_PENALTIES["multiple_sessions"]
        factors.append(f"{session_count} concurrent sessions (-0.10)")

    # Clamp
    score = round(max(0.05, min(1.0, score)), 3)
    return score, factors


def trust_label(score: float) -> str:
    if score >= 0.80: return "HIGH"
    if score >= 0.60: return "MEDIUM"
    if score >= 0.40: return "LOW"
    return "CRITICAL"


def trust_color(score: float) -> str:
    if score >= 0.80: return "#4ade80"
    if score >= 0.60: return "#fbbf24"
    if score >= 0.40: return "#fb923c"
    return "#f87171"


def evaluate_access(user: dict, session: dict, resource: dict) -> dict:
    """
    Apply Zero Trust policy to determine if access should be granted.
    Returns a decision dict with ALLOW/DENY + reasoning.
    """
    import json
    trust_score, factors = calculate_trust(user, session)
    min_trust    = resource.get("min_trust_score", 0.5)
    require_mfa  = bool(resource.get("require_mfa", 1))
    allowed_roles_raw = resource.get("allowed_roles", '["user","admin"]')

    try:
        allowed_roles = json.loads(allowed_roles_raw)
    except Exception:
        allowed_roles = ["user", "admin"]

    # Check role
    if user.get("user_role") not in allowed_roles:
        return {
            "decision": "DENY",
            "reason": f"Role '{user.get('user_role')}' not permitted for this resource",
            "trust_score": trust_score,
            "trust_label": trust_label(trust_score),
            "trust_color": trust_color(trust_score),
            "factors": factors,
            "min_trust_required": min_trust,
        }

    # Check MFA requirement
    if require_mfa and not session.get("mfa_verified"):
        return {
            "decision": "DENY",
            "reason": "This resource requires MFA verification — please verify your authenticator code",
            "trust_score": trust_score,
            "trust_label": trust_label(trust_score),
            "trust_color": trust_color(trust_score),
            "factors": factors,
            "min_trust_required": min_trust,
        }

    # Check trust score threshold
    if trust_score < min_trust:
        return {
            "decision": "DENY",
            "reason": f"Trust score {trust_score:.2f} below required {min_trust:.2f} for this resource",
            "trust_score": trust_score,
            "trust_label": trust_label(trust_score),
            "trust_color": trust_color(trust_score),
            "factors": factors,
            "min_trust_required": min_trust,
        }

    return {
        "decision": "ALLOW",
        "reason": "All Zero Trust conditions satisfied",
        "trust_score": trust_score,
        "trust_label": trust_label(trust_score),
        "trust_color": trust_color(trust_score),
        "factors": factors,
        "min_trust_required": min_trust,
    }
