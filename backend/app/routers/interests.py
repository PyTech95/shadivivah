"""Interests (the 'I like this profile' request) and chat between accepted matches."""
from fastapi import APIRouter, Body, Depends, HTTPException

from ..db import db
from ..security import active_member, current_user
from ..utils import (
    accepted_ids, blocked_ids, card, find_member, get_settings, has_paid, interest_between,
    match_details, new_id, notify, now_iso, unlimited,
)

router = APIRouter(prefix="/api", tags=["interests"])


@router.post("/interests")
def send_interest(payload: dict = Body(...), user=Depends(active_member)):
    s = get_settings()
    target = find_member(str(payload.get("to") or ""))
    if not target or target.get("role") != "user" or target["_id"] == user["_id"]:
        raise HTTPException(404, "Profile not found.")
    if target.get("status") != "active" or target.get("hidden") or target["_id"] in blocked_ids(user):
        raise HTTPException(400, "This profile is not accepting interests right now.")
    existing = interest_between(user["_id"], target["_id"])
    if existing:
        if existing["from_id"] == user["_id"]:
            raise HTTPException(409, "You have already sent an interest to this profile.")
        raise HTTPException(409, "This member has already sent you an interest. Respond to it from your Interests page.")
    limit = int(s["free_daily_interests"] or 0)
    if limit and not unlimited(user, s):
        today = now_iso()[:10]
        sent_today = db.interests.count_documents({"from_id": user["_id"], "created_at": {"$gte": today}})
        if sent_today >= limit:
            raise HTTPException(402, {
                "code": "interest_limit",
                "message": f"Free members can send {limit} interests a day. Upgrade to send more today.",
            })
    row = {
        "_id": new_id(), "from_id": user["_id"], "to_id": target["_id"], "status": "pending",
        "message": str(payload.get("message") or "").strip()[:300], "created_at": now_iso(), "responded_at": None,
    }
    db.interests.insert_one(row)
    notify(target["_id"], "interest", f"{user.get('name', 'A member')} ({user.get('profile_id')}) sent you an interest.", "/my/interests")
    return {"id": row["_id"], "status": "pending", "direction": "sent"}


@router.get("/interests")
def list_interests(box: str = "received", user=Depends(current_user)):
    uid = user["_id"]
    if box == "sent":
        q = {"from_id": uid}
    elif box == "accepted":
        q = {"status": "accepted", "$or": [{"from_id": uid}, {"to_id": uid}]}
    else:
        q = {"to_id": uid, "status": {"$in": ["pending", "declined"]}}
    rows = list(db.interests.find(q).sort("created_at", -1).limit(100))
    other_ids = [r["to_id"] if r["from_id"] == uid else r["from_id"] for r in rows]
    acc = accepted_ids(user)
    hidden = blocked_ids(user)
    people = {u["_id"]: u for u in db.users.find({"_id": {"$in": other_ids}})}
    items = []
    for r in rows:
        oid = r["to_id"] if r["from_id"] == uid else r["from_id"]
        other = people.get(oid)
        if not other or oid in hidden or other.get("status") == "blocked":
            continue
        items.append({
            "id": r["_id"], "status": r["status"], "message": r.get("message") or "",
            "direction": "sent" if r["from_id"] == uid else "received",
            "created_at": r["created_at"], "responded_at": r.get("responded_at"),
            "profile": card(other, user, acc),
        })
    return {"items": items}


@router.post("/interests/{interest_id}/respond")
def respond(interest_id: str, payload: dict = Body(...), user=Depends(active_member)):
    row = db.interests.find_one({"_id": interest_id, "to_id": user["_id"]})
    if not row:
        raise HTTPException(404, "Interest not found.")
    action = payload.get("action")
    if action not in ("accept", "decline"):
        raise HTTPException(422, "Choose accept or decline.")
    status = "accepted" if action == "accept" else "declined"
    db.interests.update_one({"_id": interest_id}, {"$set": {"status": status, "responded_at": now_iso()}})
    if status == "accepted":
        notify(row["from_id"], "accepted", f"{user.get('name', 'A member')} ({user.get('profile_id')}) accepted your interest.", f"/profile/{user['_id']}")
    return {"id": interest_id, "status": status}


@router.delete("/interests/{interest_id}")
def cancel(interest_id: str, user=Depends(current_user)):
    row = db.interests.find_one({"_id": interest_id, "from_id": user["_id"]})
    if not row:
        raise HTTPException(404, "Interest not found.")
    if row["status"] != "pending":
        raise HTTPException(400, "Only a pending interest can be withdrawn.")
    db.interests.delete_one({"_id": interest_id})
    return {"ok": True}


# ---------- chat ----------

def _conv(a, b):
    return "|".join(sorted([a, b]))


def _chat_state(user, other_id, s=None):
    """(allowed to read thread, allowed to send, reason when sending is not allowed)"""
    s = s or get_settings()
    it = interest_between(user["_id"], other_id)
    if not it or it["status"] != "accepted":
        return False, False, "Chat opens after the interest is accepted."
    if other_id in blocked_ids(user):
        return True, False, "You cannot message this member."
    m = user.get("membership") or {}
    if s["launch_free_mode"] or (has_paid(user) and m.get("can_message")):
        return True, True, ""
    return True, False, "Chat is part of paid membership. Upgrade to reply."


@router.get("/conversations")
def conversations(user=Depends(current_user)):
    uid = user["_id"]
    partner_ids = accepted_ids(user) - blocked_ids(user)
    people = {u["_id"]: u for u in db.users.find({"_id": {"$in": list(partner_ids)}})}
    items = []
    for pid, other in people.items():
        if other.get("status") == "blocked":
            continue
        conv = _conv(uid, pid)
        last = db.messages.find_one({"conv": conv}, sort=[("created_at", -1)])
        match = match_details(user, other)
        items.append({
            "profile": dict(card(other, user, partner_ids), **({"match_percent": match["percent"]} if match else {})),
            "last": None if not last else {"text": last["text"], "created_at": last["created_at"], "mine": last["from_id"] == uid},
            "unread": db.messages.count_documents({"conv": conv, "to_id": uid, "read": False}),
        })
    items.sort(key=lambda x: (x["last"] or {}).get("created_at") or "", reverse=True)
    s = get_settings()
    m = user.get("membership") or {}
    can_send = bool(s["launch_free_mode"] or (has_paid(user) and m.get("can_message")))
    return {
        "items": items, "can_send": can_send,
        "reason": "" if can_send else "Chat is part of paid membership. Upgrade to reply.",
    }


@router.get("/messages/{other_id}")
def thread(other_id: str, user=Depends(current_user)):
    other = find_member(other_id)
    if not other:
        raise HTTPException(404, "Member not found.")
    can_read, can_send, reason = _chat_state(user, other["_id"])
    if not can_read:
        raise HTTPException(403, reason)
    conv = _conv(user["_id"], other["_id"])
    rows = list(db.messages.find({"conv": conv}).sort("created_at", 1).limit(500))
    db.messages.update_many({"conv": conv, "to_id": user["_id"], "read": False}, {"$set": {"read": True}})
    match = match_details(user, other)
    return {
        "profile": dict(card(other, user, {other["_id"]}), **({"match_percent": match["percent"]} if match else {})),
        # lifestyle labels the two profiles share, shown above the conversation
        "common": match["common"] if match else [],
        "items": [{"id": r["_id"], "mine": r["from_id"] == user["_id"], "text": r["text"], "created_at": r["created_at"]} for r in rows],
        "can_send": can_send,
        "reason": reason,
    }


@router.post("/messages/{other_id}")
def send_message(other_id: str, payload: dict = Body(...), user=Depends(active_member)):
    other = find_member(other_id)
    if not other:
        raise HTTPException(404, "Member not found.")
    _, can_send, reason = _chat_state(user, other["_id"])
    if not can_send:
        raise HTTPException(402 if "paid" in reason else 403, {"code": "chat_locked", "message": reason})
    text = str(payload.get("text") or "").strip()
    if not text:
        raise HTTPException(422, "Type a message first.")
    row = {
        "_id": new_id(), "conv": _conv(user["_id"], other["_id"]), "from_id": user["_id"], "to_id": other["_id"],
        "text": text[:1000], "read": False, "created_at": now_iso(),
    }
    db.messages.insert_one(row)
    return {"id": row["_id"], "mine": True, "text": row["text"], "created_at": row["created_at"]}
