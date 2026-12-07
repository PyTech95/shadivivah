"""The logged-in member's own data: profile, photos, privacy, lists, notifications."""
from fastapi import APIRouter, Body, Depends, File, HTTPException, Response, UploadFile

from ..config import settings
from ..db import db
from ..security import current_user, verify_password
from ..services import add_member_photo, delete_member, me_payload
from ..utils import accepted_ids, blocked_ids, card, new_id, now_iso
from ..validate import clean_email, clean_mobile, clean_partner, clean_profile

router = APIRouter(prefix="/api", tags=["me"])


@router.get("/me")
def me(user=Depends(current_user)):
    return me_payload(user)


@router.put("/me/profile")
def update_profile(payload: dict = Body(...), user=Depends(current_user)):
    changes = clean_profile(payload)
    if "email" in payload and payload["email"] != user.get("email"):
        email = clean_email(payload["email"])
        if db.users.find_one({"email": email, "_id": {"$ne": user["_id"]}}):
            raise HTTPException(409, "This email is already used by another account.")
        changes["email"] = email
    if "mobile" in payload and payload["mobile"] != user.get("mobile") and user.get("role") != "admin":
        mobile = clean_mobile(payload["mobile"])
        if db.users.find_one({"mobile": mobile, "_id": {"$ne": user["_id"]}}):
            raise HTTPException(409, "This mobile number is already used by another account.")
        changes["mobile"] = mobile
    if user.get("status") == "rejected":
        # Send the corrected profile back to the approval queue.
        changes["status"] = "pending"
        changes["reject_reason"] = None
    if changes:
        changes["updated_at"] = now_iso()
        db.users.update_one({"_id": user["_id"]}, {"$set": changes})
    return me_payload(db.users.find_one({"_id": user["_id"]}))


@router.put("/me/partner")
def update_partner(payload: dict = Body(...), user=Depends(current_user)):
    db.users.update_one({"_id": user["_id"]}, {"$set": {"partner": clean_partner(payload), "updated_at": now_iso()}})
    return me_payload(db.users.find_one({"_id": user["_id"]}))


@router.put("/me/privacy")
def update_privacy(payload: dict = Body(...), user=Depends(current_user)):
    privacy = dict(user.get("privacy") or {})
    if payload.get("photo") in ("all", "members", "accepted"):
        privacy["photo"] = payload["photo"]
    if payload.get("contact") in ("premium", "accepted", "hidden"):
        privacy["contact"] = payload["contact"]
    changes = {"privacy": privacy}
    if "hidden" in payload:
        changes["hidden"] = bool(payload["hidden"])
    db.users.update_one({"_id": user["_id"]}, {"$set": changes})
    return me_payload(db.users.find_one({"_id": user["_id"]}))


@router.post("/me/delete")
def delete_account(payload: dict = Body(...), user=Depends(current_user)):
    if user.get("role") == "admin":
        raise HTTPException(400, "An admin account cannot be deleted from here.")
    if not verify_password(str(payload.get("password") or ""), user.get("password_hash")):
        raise HTTPException(400, "Password is wrong.")
    delete_member(user["_id"])
    return {"ok": True}


# ---------- photos ----------

@router.post("/me/photos")
async def upload_photo(file: UploadFile = File(...), user=Depends(current_user)):
    data = await file.read(settings.MAX_PHOTO_BYTES + 1)
    add_member_photo(user, data)
    return me_payload(db.users.find_one({"_id": user["_id"]}))


@router.delete("/me/photos/{photo_id}")
def remove_photo(photo_id: str, user=Depends(current_user)):
    photos = [p for p in (user.get("photos") or []) if p != photo_id]
    if len(photos) == len(user.get("photos") or []):
        raise HTTPException(404, "Photo not found.")
    db.photos.delete_one({"_id": photo_id, "user_id": user["_id"]})
    primary = user.get("primary_photo")
    if primary == photo_id:
        primary = photos[0] if photos else None
    db.users.update_one(
        {"_id": user["_id"]}, {"$set": {"photos": photos, "photo_count": len(photos), "primary_photo": primary}}
    )
    return me_payload(db.users.find_one({"_id": user["_id"]}))


@router.post("/me/photos/{photo_id}/primary")
def set_primary_photo(photo_id: str, user=Depends(current_user)):
    if photo_id not in (user.get("photos") or []):
        raise HTTPException(404, "Photo not found.")
    db.users.update_one({"_id": user["_id"]}, {"$set": {"primary_photo": photo_id}})
    return me_payload(db.users.find_one({"_id": user["_id"]}))


@router.get("/photos/{photo_id}")
def get_photo(photo_id: str):
    # Photo ids are long random strings and are only handed out to viewers allowed to see the photo.
    photo = db.photos.find_one({"_id": photo_id})
    if not photo:
        raise HTTPException(404, "Photo not found.")
    return Response(
        content=bytes(photo["data"]), media_type=photo["content_type"],
        headers={"Cache-Control": "private, max-age=86400"},
    )


# ---------- lists ----------

def _cards_for(ids, viewer):
    if not ids:
        return {}
    acc = accepted_ids(viewer)
    hidden = blocked_ids(viewer)
    out = {}
    for u in db.users.find({"_id": {"$in": list(ids)}}):
        if u["_id"] in hidden or u.get("status") == "blocked":
            continue
        out[u["_id"]] = card(u, viewer, acc)
    return out


@router.get("/me/shortlist")
def shortlist(user=Depends(current_user)):
    rows = list(db.shortlists.find({"user_id": user["_id"]}).sort("created_at", -1))
    cards = _cards_for([r["profile_id"] for r in rows], user)
    return {"items": [cards[r["profile_id"]] for r in rows if r["profile_id"] in cards]}


@router.post("/shortlist/{profile_id}")
def add_shortlist(profile_id: str, user=Depends(current_user)):
    if profile_id == user["_id"] or not db.users.find_one({"_id": profile_id, "role": "user"}):
        raise HTTPException(404, "Profile not found.")
    if not db.shortlists.find_one({"user_id": user["_id"], "profile_id": profile_id}):
        db.shortlists.insert_one({"_id": new_id(), "user_id": user["_id"], "profile_id": profile_id, "created_at": now_iso()})
    return {"shortlisted": True}


@router.delete("/shortlist/{profile_id}")
def remove_shortlist(profile_id: str, user=Depends(current_user)):
    db.shortlists.delete_one({"user_id": user["_id"], "profile_id": profile_id})
    return {"shortlisted": False}


@router.get("/me/visitors")
def visitors(user=Depends(current_user)):
    rows = list(db.profile_views.find({"profile_id": user["_id"]}).sort("last_at", -1).limit(60))
    cards = _cards_for([r["viewer_id"] for r in rows], user)
    return {"items": [
        {"profile": cards[r["viewer_id"]], "viewed_at": r.get("last_at")} for r in rows if r["viewer_id"] in cards
    ]}


@router.get("/me/viewed")
def viewed(user=Depends(current_user)):
    rows = list(db.profile_views.find({"viewer_id": user["_id"]}).sort("last_at", -1).limit(60))
    cards = _cards_for([r["profile_id"] for r in rows], user)
    return {"items": [
        {"profile": cards[r["profile_id"]], "viewed_at": r.get("last_at")} for r in rows if r["profile_id"] in cards
    ]}


@router.get("/me/blocked")
def blocked(user=Depends(current_user)):
    rows = list(db.blocks.find({"user_id": user["_id"]}))
    ids = [r["blocked_id"] for r in rows]
    return {"items": [card(u, user) for u in db.users.find({"_id": {"$in": ids}})]}


# ---------- notifications ----------

@router.get("/me/notifications")
def notifications(user=Depends(current_user)):
    rows = list(db.notifications.find({"user_id": user["_id"]}).sort("created_at", -1).limit(40))
    return {"items": [
        {"id": r["_id"], "kind": r["kind"], "text": r["text"], "link": r.get("link") or "", "read": r["read"], "created_at": r["created_at"]}
        for r in rows
    ]}


@router.post("/me/notifications/read")
def read_notifications(user=Depends(current_user)):
    db.notifications.update_many({"user_id": user["_id"], "read": False}, {"$set": {"read": True}})
    return {"ok": True}


# ---------- saved searches ----------

@router.get("/me/saved-searches")
def saved_searches(user=Depends(current_user)):
    rows = list(db.saved_searches.find({"user_id": user["_id"]}).sort("created_at", -1))
    return {"items": [{"id": r["_id"], "name": r["name"], "query": r["query"]} for r in rows]}


@router.post("/me/saved-searches")
def save_search(payload: dict = Body(...), user=Depends(current_user)):
    name = str(payload.get("name") or "").strip()[:60] or "My search"
    query = str(payload.get("query") or "")[:2000]
    if db.saved_searches.count_documents({"user_id": user["_id"]}) >= 10:
        raise HTTPException(400, "You can save up to 10 searches. Delete one to save another.")
    row = {"_id": new_id(), "user_id": user["_id"], "name": name, "query": query, "created_at": now_iso()}
    db.saved_searches.insert_one(row)
    return {"id": row["_id"], "name": name, "query": query}


@router.delete("/me/saved-searches/{search_id}")
def delete_saved_search(search_id: str, user=Depends(current_user)):
    db.saved_searches.delete_one({"_id": search_id, "user_id": user["_id"]})
    return {"ok": True}
