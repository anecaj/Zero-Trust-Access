# ZeroTrust AC — Zero Trust Access Control System

A working Zero Trust implementation with MFA, real-time trust scoring, policy-based access control, and a full audit trail.

**Live demo:** `https://anecaj.github.io/Zero-Trust-Access/`
**Backend API:** `https://zero-trust-api.onrender.com`

---

## Zero Trust Principles Implemented

| Principle | Implementation |
|-----------|---------------|
| Never trust, always verify | Every request re-evaluated against policy |
| Least privilege | Resources only accessible at required trust threshold |
| Assume breach | Full audit log of every access attempt |
| MFA required | TOTP-based MFA raises trust score significantly |
| Device awareness | Device fingerprinting affects trust score |
| Continuous verification | Trust score recalculated on every request |

---

## Trust Score Engine

Base score: **0.60**

| Factor | Effect |
|--------|--------|
| MFA verified this session | +0.30 |
| MFA configured on account | +0.10 |
| Known device | +0.15 |
| Business hours (8am-8pm) | +0.10 |
| Single active session | +0.05 |
| No MFA configured | -0.30 |
| Unknown device | -0.15 |
| Outside business hours | -0.10 |
| Multiple concurrent sessions | -0.10 |

---

## Resource Sensitivity Levels

| Resource | Sensitivity | Min Trust | Requires MFA |
|----------|------------|-----------|-------------|
| Public Portal | LOW | 20% | No |
| Internal API | MEDIUM | 50% | No |
| HR System | HIGH | 65% | Yes |
| Finance System | HIGH | 75% | Yes |
| Admin Console | CRITICAL | 85% | Yes |
| Secrets Vault | CRITICAL | 90% | Yes |

---

## Stack

| Layer | Tech |
|-------|------|
| Backend | Python, Flask, SQLite |
| Auth | JWT (PyJWT), bcrypt, TOTP (pyotp) |
| Frontend | React, Vite |
| QR Codes | qrcode.react |
| Hosting | Render.com + GitHub Pages |

---

## Local Setup

### Backend
```bash
cd backend
pip install -r requirements.txt
python app.py   # runs on port 5002
```

### Frontend
```bash
cd frontend
npm install
npm run dev     # runs on port 5173
```

---

## Deploy

### Backend → Render.com
1. New Web Service → connect repo → Root Directory: `backend`
2. Build: `pip install -r requirements.txt`
3. Start: `gunicorn app:app --workers 1 --bind 0.0.0.0:$PORT --timeout 120 --preload`
4. Free tier

### Frontend → GitHub Pages
1. Settings → Pages → GitHub Actions
2. Secret: `VITE_API_URL` = `https://your-render-url.onrender.com/api`
3. Push to main → auto-deploys
