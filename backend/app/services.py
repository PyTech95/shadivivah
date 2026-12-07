"""Business rules shared by several routers."""
import time

from fastapi import HTTPException

from .config import settings
from .db import db
from .utils import (
    completion, full, get_settings, iso_in, membership_info, new_id, notify, now_iso, unlimited,
)

DEFAULT_PRIVACY = {"photo": "all", "contact": "premium"}


def privacy_of(u):
    out = dict(DEFAULT_PRIVACY)
    out.update(u.get("privacy") or {})
    return out


def views_info(u, s=None):
    s = s or get_settings()
    return {
        "used": db.profile_views.count_documents({"viewer_id": u["_id"]}),
        "limit": int(s["free_profile_views"]),
        "unlimited": unlimited(u, s),
    }


def me_payload(u):
    """Everything the logged-in member's own screens need."""
    s = get_settings()
    uid = u["_id"]
    d = full(u, u)
    d.update({
        "name": u.get("name"),
        "email": u.get("email"),
        "mobile": u.get("mobile"),
        "role": u.get("role", "user"),
        "status": u.get("status"),
        "reject_reason": u.get("reject_reason"),
        "dob": u.get("dob"),
        "hidden": bool(u.get("hidden")),
        "privacy": privacy_of(u),
        "membership": membership_info(u),
        "views": views_info(u, s),
        "completion": completion(u),
        "counts": {
            "interests_pending": db.interests.count_documents({"to_id": uid, "status": "pending"}),
            "unread_messages": db.messages.count_documents({"to_id": uid, "read": False}),
            "unread_notifications": db.notifications.count_documents({"user_id": uid, "read": False}),
            "shortlist": db.shortlists.count_documents({"user_id": uid}),
            "visitors": db.profile_views.count_documents({"profile_id": uid}),
        },
    })
    return d


def activate_membership(user_id, plan, source="online"):
    membership = {
        "plan_code": plan["code"],
        "plan_name": plan["name"],
        "started_at": now_iso(),
        "expires_at": iso_in(days=int(plan.get("duration_days") or 30)),
        "contact_views_left": int(plan.get("contact_views") or 0),
        "can_message": bool(plan.get("can_message")),
        "source": source,
    }
    db.users.update_one(
        {"_id": user_id},
        {"$set": {"membership": membership, "boost": 1 if plan.get("featured_listing") else 0}},
    )
    notify(
        user_id, "membership",
        f"Your {plan['name']} membership is active till {membership['expires_at'][:10]}.", "/my/membership",
    )
    return membership


_last_maintenance = 0.0


def maintenance(force=False):
    """Housekeeping that has to happen now and then: expire paid plans."""
    global _last_maintenance
    if not force and time.time() - _last_maintenance < 1800:
        return
    _last_maintenance = time.time()
    stamp = now_iso()
    expired = list(db.users.find({
        "membership.plan_code": {"$nin": [None, "free"]},
        "membership.expires_at": {"$lt": stamp},
        "membership.expiry_notified": {"$ne": True},
    }))
    for u in expired:
        db.users.update_one({"_id": u["_id"]}, {"$set": {"boost": 0, "membership.expiry_notified": True}})
        notify(
            u["_id"], "membership",
            f"Your {u['membership'].get('plan_name', 'paid')} membership has ended. Renew to keep contacting matches.",
            "/plans",
        )


def delete_member(uid):
    """Remove a member and everything attached to them."""
    db.photos.delete_many({"user_id": uid})
    db.interests.delete_many({"$or": [{"from_id": uid}, {"to_id": uid}]})
    db.shortlists.delete_many({"$or": [{"user_id": uid}, {"profile_id": uid}]})
    db.profile_views.delete_many({"$or": [{"viewer_id": uid}, {"profile_id": uid}]})
    db.contact_unlocks.delete_many({"$or": [{"viewer_id": uid}, {"profile_id": uid}]})
    db.blocks.delete_many({"$or": [{"user_id": uid}, {"blocked_id": uid}]})
    db.messages.delete_many({"$or": [{"from_id": uid}, {"to_id": uid}]})
    db.notifications.delete_many({"user_id": uid})
    db.saved_searches.delete_many({"user_id": uid})
    db.users.delete_one({"_id": uid})


# ---------- photos ----------

def image_type(data: bytes):
    """Content type of an uploaded image, judged by its first bytes (not the file name)."""
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def checked_image(data: bytes):
    if len(data) > settings.MAX_PHOTO_BYTES:
        raise HTTPException(413, f"Photo is too large. Keep it under {settings.MAX_PHOTO_BYTES // (1024 * 1024)} MB.")
    content_type = image_type(data)
    if not content_type:
        raise HTTPException(415, "Upload a JPG, PNG or WebP photo.")
    return content_type


def add_member_photo(user, data: bytes):
    """Store a profile photo for a member. Used by the member's own upload and by the admin panel."""
    content_type = checked_image(data)
    photos = list(user.get("photos") or [])
    if len(photos) >= settings.MAX_PHOTOS:
        raise HTTPException(400, f"A profile can keep up to {settings.MAX_PHOTOS} photos. Remove one to add another.")
    pid = new_id()
    db.photos.insert_one({
        "_id": pid, "user_id": user["_id"], "content_type": content_type, "data": data, "created_at": now_iso(),
    })
    photos.append(pid)
    db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"photos": photos, "photo_count": len(photos), "primary_photo": user.get("primary_photo") or pid}},
    )
    return pid
