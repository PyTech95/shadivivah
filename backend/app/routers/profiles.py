"""Search, matches, viewing a profile (with the free-view limit), contact, block, report."""
import re
from typing import List, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from .. import masters as M
from ..db import db
from ..security import active_member, current_user, optional_user
from ..services import maintenance, privacy_of, views_info
from ..utils import (
    VEG_DIETS, accepted_ids, blocked_ids, card, dob_range, find_member, full, get_settings, has_paid,
    interest_between, match_details, new_id, now_iso, unlimited,
)

router = APIRouter(prefix="/api", tags=["profiles"])

REPORT_REASONS = [
    "Fake profile", "Wrong information", "Asking for money", "Abusive behaviour", "Already married", "Other",
]

SORTS = {
    "relevance": [("boost", -1), ("last_active", -1)],
    "newest": [("created_at", -1)],
    "active": [("last_active", -1)],
    "age_asc": [("dob", -1)],
    "age_desc": [("dob", 1)],
}


def base_query(viewer):
    q = {"role": "user", "status": "active", "hidden": {"$ne": True}}
    if viewer:
        q["_id"] = {"$nin": list(blocked_ids(viewer) | {viewer["_id"]})}
    return q


def _paginate(page, page_size, total):
    page_size = max(1, min(30, page_size))
    pages = max(1, -(-total // page_size))
    page = max(1, min(page, pages))
    return page, page_size, pages


@router.get("/search")
def search(
    gender: Optional[str] = None,
    age_min: Optional[int] = None,
    age_max: Optional[int] = None,
    height_min: Optional[int] = None,
    height_max: Optional[int] = None,
    marital_status: List[str] = Query(default=[]),
    religion: List[str] = Query(default=[]),
    caste: List[str] = Query(default=[]),
    mother_tongue: List[str] = Query(default=[]),
    education: List[str] = Query(default=[]),
    profession: List[str] = Query(default=[]),
    state: List[str] = Query(default=[]),
    diet: List[str] = Query(default=[]),
    lifestyle: List[str] = Query(default=[]),
    manglik: Optional[str] = None,
    income_min: Optional[int] = None,
    city: Optional[str] = None,
    with_photo: bool = False,
    verified_only: bool = False,
    profile_id: Optional[str] = None,
    sort: str = "relevance",
    page: int = 1,
    page_size: int = 12,
    viewer=Depends(optional_user),
):
    maintenance()
    q = base_query(viewer)
    if profile_id and profile_id.strip():
        q["profile_id"] = profile_id.strip().upper()
    else:
        if gender in ("male", "female"):
            q["gender"] = gender
        age = dob_range(age_min, age_max)
        if age:
            q["dob"] = age
        height = {}
        if height_min:
            height["$gte"] = height_min
        if height_max:
            height["$lte"] = height_max
        if height:
            q["height_cm"] = height
        for field, values in (
            ("marital_status", marital_status), ("religion", religion), ("caste", caste),
            ("mother_tongue", mother_tongue), ("education", education), ("profession", profession),
            ("state", state), ("diet", diet),
        ):
            values = [v for v in values if v]
            if values:
                q[field] = {"$in": values}
        if manglik:
            q["manglik"] = manglik
        if income_min:
            q["annual_income"] = {"$gte": income_min}
        if city and city.strip():
            q["city"] = {"$regex": "^" + re.escape(city.strip()), "$options": "i"}
        if with_photo:
            q["photo_count"] = {"$gt": 0}
        if verified_only:
            q["verified"] = True
        # lifestyle labels: two come from the smoking and diet answers, the rest are interests the member picked
        wanted = [v for v in lifestyle if v in M.LIFESTYLE]
        extra = []
        if "Non-smoker" in wanted:
            extra.append({"smoke": "No"})
        if "Vegetarian" in wanted:
            extra.append({"diet": {"$in": list(VEG_DIETS)}})
        picked = [v for v in wanted if v in M.INTERESTS]
        if picked:
            extra.append({"interests": {"$all": picked}})
        if extra:
            q["$and"] = extra

    total = db.users.count_documents(q)
    page, page_size, pages = _paginate(page, page_size, total)
    acc = accepted_ids(viewer)
    member = bool(viewer and viewer.get("role") == "user")

    def with_match(u):
        c = card(u, viewer, acc)
        if member and u["_id"] != viewer["_id"]:
            m = match_details(viewer, u)
            if m:
                c["match_percent"] = m["percent"]
        return c

    if sort == "match" and member:
        # best fit first: score a generous slice of the results, then page through it
        scored = [with_match(u) for u in db.users.find(q).sort(SORTS["relevance"]).limit(400)]
        scored.sort(key=lambda c: c.get("match_percent", -1), reverse=True)
        return {"items": scored[(page - 1) * page_size: page * page_size], "total": total, "page": page, "pages": pages}
    rows = db.users.find(q).sort(SORTS.get(sort, SORTS["relevance"])).skip((page - 1) * page_size).limit(page_size)
    return {"items": [with_match(u) for u in rows], "total": total, "page": page, "pages": pages}


@router.get("/matches")
def matches(page: int = 1, page_size: int = 12, user=Depends(current_user)):
    """Profiles of the opposite gender, best fit for the member's partner preferences first."""
    if user.get("role") == "admin" or user.get("gender") not in ("male", "female"):
        return {"items": [], "total": 0, "page": 1, "pages": 1, "has_preferences": False}
    p = user.get("partner") or {}
    q = base_query(user)
    q["gender"] = "female" if user["gender"] == "male" else "male"
    age = dob_range(p.get("age_min"), p.get("age_max"))
    if age:
        q["dob"] = age
    if p.get("religion"):
        q["religion"] = {"$in": p["religion"]}
    if p.get("marital_status"):
        q["marital_status"] = {"$in": p["marital_status"]}
    rows = list(db.users.find(q).sort("last_active", -1).limit(300))
    scored = []
    for r in rows:
        m = match_details(user, r)
        scored.append((m["percent"] if m else 0, r))
    scored.sort(key=lambda x: x[0], reverse=True)
    total = len(scored)
    page, page_size, pages = _paginate(page, page_size, total)
    acc = accepted_ids(user)
    items = []
    for percent, r in scored[(page - 1) * page_size: page * page_size]:
        c = card(r, user, acc)
        c["match_percent"] = percent
        items.append(c)
    has_prefs = any(v not in (None, "", [], "Any") for v in p.values())
    return {"items": items, "total": total, "page": page, "pages": pages, "has_preferences": has_prefs}


def _contact_for(viewer, target, s, accepted):
    """Contact details the viewer is allowed to see right now, or None."""
    own = viewer["_id"] == target["_id"]
    if own or viewer.get("role") == "admin":
        return {"mobile": target.get("mobile"), "email": target.get("email")}
    rule = privacy_of(target)["contact"]
    if rule == "hidden":
        return None
    if rule == "accepted" and not accepted:
        return None
    unlocked = db.contact_unlocks.find_one({"viewer_id": viewer["_id"], "profile_id": target["_id"]})
    if unlocked or (s["launch_free_mode"] and accepted):
        return {"mobile": target.get("mobile"), "email": target.get("email")}
    return None


def _can_chat(viewer, s, accepted):
    if not accepted:
        return False, "Chat opens after the interest is accepted."
    m = viewer.get("membership") or {}
    if s["launch_free_mode"] or (has_paid(viewer) and m.get("can_message")):
        return True, ""
    return False, "Chat is part of paid membership."


def _visible_target(ident, viewer):
    target = find_member(ident)
    if not target or target.get("role") != "user":
        raise HTTPException(404, "This profile does not exist.")
    own = viewer["_id"] == target["_id"]
    admin = viewer.get("role") == "admin"
    if not own and not admin:
        if target.get("status") != "active" or target.get("hidden"):
            raise HTTPException(404, "This profile is not available right now.")
        if target["_id"] in blocked_ids(viewer) and not db.blocks.find_one({"user_id": viewer["_id"], "blocked_id": target["_id"]}):
            raise HTTPException(404, "This profile is not available right now.")
    return target


@router.get("/profiles/{ident}")
def view_profile(ident: str, viewer=Depends(current_user)):
    s = get_settings()
    target = _visible_target(ident, viewer)
    own = viewer["_id"] == target["_id"]
    stamp = now_iso()

    if not own and viewer.get("role") != "admin":
        seen = db.profile_views.find_one({"viewer_id": viewer["_id"], "profile_id": target["_id"]})
        if seen:
            db.profile_views.update_one({"_id": seen["_id"]}, {"$set": {"last_at": stamp}})
        else:
            if not unlimited(viewer, s):
                used = db.profile_views.count_documents({"viewer_id": viewer["_id"]})
                if used >= int(s["free_profile_views"]):
                    raise HTTPException(402, {
                        "code": "view_limit",
                        "message": f"You have opened all {int(s['free_profile_views'])} profiles included in the free plan. Upgrade to keep viewing.",
                        "used": used,
                        "limit": int(s["free_profile_views"]),
                    })
            db.profile_views.insert_one({
                "_id": new_id(), "viewer_id": viewer["_id"], "profile_id": target["_id"],
                "created_at": stamp, "last_at": stamp,
            })

    it = None if own else interest_between(viewer["_id"], target["_id"])
    accepted = bool(it and it["status"] == "accepted")
    acc = {target["_id"]} if accepted else set()
    can_chat, chat_reason = (False, "") if own else _can_chat(viewer, s, accepted)
    rule = privacy_of(target)["contact"]
    return {
        "profile": full(target, viewer, acc),
        "relation": {
            "own": own,
            "interest": None if not it else {
                "id": it["_id"], "status": it["status"],
                "direction": "sent" if it["from_id"] == viewer["_id"] else "received",
            },
            "shortlisted": bool(db.shortlists.find_one({"user_id": viewer["_id"], "profile_id": target["_id"]})),
            "blocked": bool(db.blocks.find_one({"user_id": viewer["_id"], "blocked_id": target["_id"]})),
            "contact": _contact_for(viewer, target, s, accepted),
            "contact_rule": rule,
            "can_chat": can_chat,
            "chat_reason": chat_reason,
        },
        "match": None if own else match_details(viewer, target),
        "views": views_info(viewer, s),
    }


@router.post("/profiles/{ident}/contact")
def unlock_contact(ident: str, viewer=Depends(active_member)):
    s = get_settings()
    target = _visible_target(ident, viewer)
    it = interest_between(viewer["_id"], target["_id"])
    accepted = bool(it and it["status"] == "accepted")
    existing = _contact_for(viewer, target, s, accepted)
    if existing:
        return {"contact": existing}
    rule = privacy_of(target)["contact"]
    if rule == "hidden":
        raise HTTPException(403, "This member has chosen to keep contact details private.")
    if rule == "accepted" and not accepted:
        raise HTTPException(403, "This member shares contact details only after accepting an interest. Send an interest first.")
    if s["launch_free_mode"]:
        raise HTTPException(403, "Contact details open once your interest is accepted. Send an interest first.")
    if not has_paid(viewer):
        raise HTTPException(402, {"code": "premium_required", "message": "Contact details are part of paid membership."})
    left = int((viewer.get("membership") or {}).get("contact_views_left") or 0)
    if left <= 0:
        raise HTTPException(402, {"code": "contacts_used", "message": "You have used all contact views in your plan. Upgrade or renew to see more."})
    db.users.update_one({"_id": viewer["_id"]}, {"$inc": {"membership.contact_views_left": -1}})
    db.contact_unlocks.insert_one({
        "_id": new_id(), "viewer_id": viewer["_id"], "profile_id": target["_id"], "created_at": now_iso(),
    })
    return {"contact": {"mobile": target.get("mobile"), "email": target.get("email")}, "contact_views_left": left - 1}


@router.post("/profiles/{ident}/block")
def block(ident: str, viewer=Depends(current_user)):
    target = find_member(ident)
    if not target or target["_id"] == viewer["_id"]:
        raise HTTPException(404, "Profile not found.")
    if not db.blocks.find_one({"user_id": viewer["_id"], "blocked_id": target["_id"]}):
        db.blocks.insert_one({"_id": new_id(), "user_id": viewer["_id"], "blocked_id": target["_id"], "created_at": now_iso()})
    db.shortlists.delete_one({"user_id": viewer["_id"], "profile_id": target["_id"]})
    return {"blocked": True}


@router.delete("/profiles/{ident}/block")
def unblock(ident: str, viewer=Depends(current_user)):
    target = find_member(ident)
    if target:
        db.blocks.delete_one({"user_id": viewer["_id"], "blocked_id": target["_id"]})
    return {"blocked": False}


@router.post("/profiles/{ident}/report")
def report(ident: str, payload: dict = Body(...), viewer=Depends(current_user)):
    target = find_member(ident)
    if not target or target["_id"] == viewer["_id"]:
        raise HTTPException(404, "Profile not found.")
    reason = payload.get("reason")
    if reason not in REPORT_REASONS:
        raise HTTPException(422, "Choose a reason for the report.")
    db.reports.insert_one({
        "_id": new_id(), "reporter_id": viewer["_id"], "profile_id": target["_id"], "reason": reason,
        "details": str(payload.get("details") or "").strip()[:1000], "status": "open", "admin_note": "",
        "created_at": now_iso(),
    })
    return {"ok": True}
