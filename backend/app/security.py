"""Password hashing, login tokens and the FastAPI dependencies that guard routes."""
from datetime import timedelta
from typing import Optional

import bcrypt
import jwt
from fastapi import Depends, Header, HTTPException

from .config import settings
from .db import db
from .utils import now, now_iso


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8")[:72], bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8")[:72], (hashed or "").encode("utf-8"))
    except Exception:
        return False


def make_token(user) -> str:
    payload = {"sub": user["_id"], "role": user.get("role", "user"), "exp": now() + timedelta(hours=settings.JWT_HOURS)}
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")


def _user_from_header(authorization: Optional[str]):
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    try:
        payload = jwt.decode(authorization[7:].strip(), settings.JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    return db.users.find_one({"_id": payload.get("sub")})


def optional_user(authorization: Optional[str] = Header(default=None)):
    u = _user_from_header(authorization)
    if u and u.get("status") == "blocked":
        return None
    return u


def current_user(authorization: Optional[str] = Header(default=None)):
    u = _user_from_header(authorization)
    if not u:
        raise HTTPException(401, "Log in to continue.")
    if u.get("status") == "blocked":
        raise HTTPException(403, "This account is blocked. Contact support.")
    # Keep "last active" fresh without writing on every request.
    stamp = now_iso()
    if (u.get("last_active") or "")[:15] != stamp[:15]:
        db.users.update_one({"_id": u["_id"]}, {"$set": {"last_active": stamp}})
        u["last_active"] = stamp
    return u


def active_member(user=Depends(current_user)):
    """A member whose profile has been approved. Needed to contact other members."""
    if user.get("role") == "admin":
        return user
    if user.get("status") == "pending":
        raise HTTPException(403, "Your profile is waiting for approval. You can do this once it is approved.")
    if user.get("status") == "rejected":
        raise HTTPException(403, "Your profile was not approved. Update it and contact support.")
    return user


def admin_user(user=Depends(current_user)):
    if user.get("role") != "admin":
        raise HTTPException(403, "Admin access only.")
    return user
