"""
SQLite database layer for Zero Trust Access Control System.
All column names carefully chosen to avoid SQL reserved words.
"""
import sqlite3
import os
import json
import uuid
from datetime import datetime, timezone

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ztac.db")

def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn

def init_db():
    conn = get_conn()
    c = conn.cursor()

    # Users table
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            totp_secret TEXT,
            mfa_enabled INTEGER DEFAULT 0,
            user_role TEXT DEFAULT 'user',
            created_at TEXT NOT NULL
        )
    """)

    # Sessions table
    c.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            session_id TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            device_hash TEXT,
            ip_addr TEXT,
            user_agent TEXT,
            trust_score REAL DEFAULT 0.5,
            mfa_verified INTEGER DEFAULT 0,
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # Audit log table
    c.execute("""
        CREATE TABLE IF NOT EXISTS audit_log (
            log_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            username TEXT,
            action_type TEXT NOT NULL,
            resource_name TEXT,
            ip_addr TEXT,
            trust_score REAL,
            decision TEXT,
            denial_reason TEXT,
            logged_at TEXT NOT NULL
        )
    """)

    # Policies table
    c.execute("""
        CREATE TABLE IF NOT EXISTS policies (
            policy_id INTEGER PRIMARY KEY AUTOINCREMENT,
            policy_name TEXT NOT NULL,
            resource_name TEXT NOT NULL,
            min_trust_score REAL DEFAULT 0.5,
            require_mfa INTEGER DEFAULT 1,
            allowed_roles TEXT DEFAULT '["user","admin"]',
            is_active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL
        )
    """)

    # Resources table
    c.execute("""
        CREATE TABLE IF NOT EXISTS resources (
            resource_id INTEGER PRIMARY KEY AUTOINCREMENT,
            resource_name TEXT NOT NULL,
            description TEXT,
            sensitivity TEXT DEFAULT 'MEDIUM',
            policy_id INTEGER,
            FOREIGN KEY (policy_id) REFERENCES policies(policy_id)
        )
    """)

    conn.commit()
    conn.close()
    _seed_demo_data()


def _seed_demo_data():
    """Seed policies and resources if they don't exist yet."""
    conn = get_conn()
    c = conn.cursor()

    if c.execute("SELECT COUNT(*) FROM policies").fetchone()[0] > 0:
        conn.close()
        return

    now = datetime.now(timezone.utc).isoformat()

    # Insert policies
    policies = [
        ("Public Portal Policy",    "public-portal",    0.20, 0, '["user","admin"]'),
        ("Internal API Policy",     "internal-api",     0.50, 0, '["user","admin"]'),
        ("HR System Policy",        "hr-system",        0.65, 1, '["user","admin"]'),
        ("Finance System Policy",   "finance-system",   0.75, 1, '["user","admin"]'),
        ("Admin Console Policy",    "admin-console",    0.85, 1, '["admin"]'),
        ("Secrets Vault Policy",    "secrets-vault",    0.90, 1, '["admin"]'),
    ]
    for name, resource, min_trust, req_mfa, roles in policies:
        c.execute("""
            INSERT INTO policies (policy_name, resource_name, min_trust_score,
                                  require_mfa, allowed_roles, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (name, resource, min_trust, req_mfa, roles, now))

    conn.commit()

    # Insert resources
    resources = [
        ("Public Portal",   "Company public-facing portal",               "LOW",      1),
        ("Internal API",    "Internal microservices API gateway",          "MEDIUM",   2),
        ("HR System",       "Employee records and payroll data",           "HIGH",     3),
        ("Finance System",  "Financial reports and transactions",          "HIGH",     4),
        ("Admin Console",   "System administration and user management",   "CRITICAL", 5),
        ("Secrets Vault",   "Credentials, API keys, and certificates",     "CRITICAL", 6),
    ]
    for name, desc, sensitivity, policy_id in resources:
        c.execute("""
            INSERT INTO resources (resource_name, description, sensitivity, policy_id)
            VALUES (?, ?, ?, ?)
        """, (name, desc, sensitivity, policy_id))

    conn.commit()
    conn.close()


# ── User queries ───────────────────────────────────────────────────────────────

def create_user(username, email, password_hash):
    conn = get_conn()
    try:
        conn.execute("""
            INSERT INTO users (username, email, password_hash, created_at)
            VALUES (?, ?, ?, ?)
        """, (username, email, password_hash, datetime.now(timezone.utc).isoformat()))
        conn.commit()
        return conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
    finally:
        conn.close()

def get_user_by_username(username):
    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()

def get_user_by_id(user_id):
    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()

def update_totp(user_id, secret):
    conn = get_conn()
    conn.execute("UPDATE users SET totp_secret=? WHERE id=?", (secret, user_id))
    conn.commit()
    conn.close()

def enable_mfa(user_id):
    conn = get_conn()
    conn.execute("UPDATE users SET mfa_enabled=1 WHERE id=?", (user_id,))
    conn.commit()
    conn.close()


# ── Session queries ────────────────────────────────────────────────────────────

def create_session(user_id, device_hash, ip_addr, user_agent, trust_score, expires_at):
    session_id = str(uuid.uuid4())
    conn = get_conn()
    conn.execute("""
        INSERT INTO sessions (session_id, user_id, device_hash, ip_addr,
                              user_agent, trust_score, created_at, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (session_id, user_id, device_hash, ip_addr, user_agent, trust_score,
          datetime.now(timezone.utc).isoformat(), expires_at))
    conn.commit()
    conn.close()
    return session_id

def mark_mfa_verified(session_id):
    conn = get_conn()
    conn.execute("UPDATE sessions SET mfa_verified=1 WHERE session_id=?", (session_id,))
    conn.commit()
    conn.close()

def get_session(session_id):
    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM sessions WHERE session_id=? AND is_active=1",
                           (session_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()

def deactivate_session(session_id):
    conn = get_conn()
    conn.execute("UPDATE sessions SET is_active=0 WHERE session_id=?", (session_id,))
    conn.commit()
    conn.close()

def get_active_sessions():
    conn = get_conn()
    try:
        rows = conn.execute("""
            SELECT s.*, u.username, u.email
            FROM sessions s JOIN users u ON s.user_id = u.id
            WHERE s.is_active=1 ORDER BY s.created_at DESC LIMIT 50
        """).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()

def count_user_sessions(user_id):
    conn = get_conn()
    try:
        return conn.execute(
            "SELECT COUNT(*) FROM sessions WHERE user_id=? AND is_active=1",
            (user_id,)
        ).fetchone()[0]
    finally:
        conn.close()

def is_known_device(user_id, device_hash):
    conn = get_conn()
    try:
        count = conn.execute(
            "SELECT COUNT(*) FROM sessions WHERE user_id=? AND device_hash=?",
            (user_id, device_hash)
        ).fetchone()[0]
        return count > 0
    finally:
        conn.close()


# ── Audit log ──────────────────────────────────────────────────────────────────

def write_audit(user_id, username, action_type, resource_name=None,
                ip_addr=None, trust_score=None, decision=None, reason=None):
    conn = get_conn()
    conn.execute("""
        INSERT INTO audit_log (user_id, username, action_type, resource_name,
                               ip_addr, trust_score, decision, denial_reason, logged_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (user_id, username, action_type, resource_name, ip_addr,
          trust_score, decision, reason, datetime.now(timezone.utc).isoformat()))
    conn.commit()
    conn.close()

def get_audit_log(limit=100):
    conn = get_conn()
    try:
        rows = conn.execute(
            "SELECT * FROM audit_log ORDER BY logged_at DESC LIMIT ?", (limit,)
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


# ── Resources & policies ───────────────────────────────────────────────────────

def get_all_resources():
    conn = get_conn()
    try:
        rows = conn.execute("""
            SELECT r.*, p.min_trust_score, p.require_mfa, p.allowed_roles, p.policy_name
            FROM resources r
            LEFT JOIN policies p ON r.policy_id = p.policy_id
            ORDER BY r.resource_id
        """).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()

def get_policies():
    conn = get_conn()
    try:
        rows = conn.execute("SELECT * FROM policies ORDER BY policy_id").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()

def update_policy(policy_id, min_trust_score, require_mfa):
    conn = get_conn()
    conn.execute("""
        UPDATE policies SET min_trust_score=?, require_mfa=?
        WHERE policy_id=?
    """, (min_trust_score, require_mfa, policy_id))
    conn.commit()
    conn.close()
