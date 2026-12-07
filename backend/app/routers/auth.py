"""Registration, login and password change."""
import time

from fastapi import APIRouter, Body, Depends, HTTPException

from ..db import db
from ..security import current_user, hash_password, make_token, verify_password
from ..services import me_payload
from ..utils import get_settings, new_id, next_profile_id, notify, now_iso
from ..validate import (
    clean_dob, clean_email, clean_gender, clean_mobile, clean_partner, clean_password, clean_profile,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# identifier -> list of failed-attempt timestamps (in memory; resets on restart)
_failed = {}
MAX_FAILS = 8
WINDOW_SECONDS = 15 * 60


@router.post("/register")
def register(payload: dict = Body(...)):
    s = get_settings()
    gender = clean_gender(payload.get("gender"))
    email = clean_email(payload.get("email"))
    mobile = clean_mobile(payload.get("mobile"))
    password = clean_password(payload.get("password"))
    dob = clean_dob(payload.get("dob"), gender)
    profile = clean_profile(payload)
    if not profile.get("name") or len(profile["name"]) < 2:
        raise HTTPException(422, "Enter the full name.")
    for required, label in (("religion", "religion"), ("mother_tongue", "mother tongue"), ("marital_status", "marital status")):
        if not profile.get(required):
            raise HTTPException(422, f"Choose a {label}.")
    if not payload.get("accept_terms"):
        raise HTTPException(422, "Accept the terms and privacy policy to register.")

    if db.users.find_one({"email": email}):
        raise HTTPException(409, "This email is already registered. Log in instead.")
    if db.users.find_one({"mobile": mobile}):
        raise HTTPException(409, "This mobile number is already registered. Log in instead.")

    stamp = now_iso()
    user = {
        "_id": new_id(),
        "profile_id": next_profile_id(),
        "role": "user",
        "status": "pending" if s["require_approval"] else "active",
        "verified": False,
        "email": email,
        "mobile": mobile,
        "password_hash": hash_password(password),
        "gender": gender,
        "dob": dob,
        "photos": [],
        "primary_photo": None,
        "photo_count": 0,
        "privacy": {"photo": "all", "contact": "premium"},
        "hidden": False,
        "boost": 0,
        "membership": {"plan_code": "free"},
        "partner": clean_partner(payload.get("partner")) if payload.get("partner") else {},
        "created_at": stamp,
        "last_active": stamp,
    }
    user.update({k: v for k, v in profile.items() if v is not None})
    user.setdefault("profile_for", "Self")
    db.users.insert_one(user)
    if user["status"] == "pending":
        notify(user["_id"], "welcome", "Welcome! Your profile is with our team for approval. Meanwhile, complete it and add a photo.", "/my/profile")
    else:
        notify(user["_id"], "welcome", "Welcome! Complete your profile and add a photo to get better matches.", "/my/profile")
    return {"token": make_token(user), "user": me_payload(user)}


@router.post("/login")
def login(payload: dict = Body(...)):
    identifier = str(payload.get("identifier") or "").strip().lower()
    password = str(payload.get("password") or "")
    if not identifier or not password:
        raise HTTPException(422, "Enter your email or mobile number and your password.")

    cutoff = time.time() - WINDOW_SECONDS
    attempts = [t for t in _failed.get(identifier, []) if t > cutoff]
    if len(attempts) >= MAX_FAILS:
        raise HTTPException(429, "Too many wrong attempts. Try again after 15 minutes.")

    digits = "".join(ch for ch in identifier if ch.isdigit())
    user = db.users.find_one({"email": identifier})
    if not user and len(digits) >= 10:
        user = db.users.find_one({"mobile": digits[-10:]})
    if not user or not verify_password(password, user.get("password_hash")):
        attempts.append(time.time())
        _failed[identifier] = attempts
        raise HTTPException(401, "Wrong email/mobile or password.")
    if user.get("status") == "blocked":
        raise HTTPException(403, "This account is blocked. Contact support.")
    _failed.pop(identifier, None)
    db.users.update_one({"_id": user["_id"]}, {"$set": {"last_active": now_iso()}})
    return {"token": make_token(user), "user": me_payload(user)}


@router.post("/change-password")
def change_password(payload: dict = Body(...), user=Depends(current_user)):
    if not verify_password(str(payload.get("current_password") or ""), user.get("password_hash")):
        raise HTTPException(400, "Current password is wrong.")
    new_password = clean_password(payload.get("new_password"))
    db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"password_hash": hash_password(new_password), "must_change_password": False}},
    )
    return {"ok": True}
