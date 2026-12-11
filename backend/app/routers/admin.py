"""Admin panel APIs: dashboard, members, approvals, plans, payments, reports, stories, settings."""
import csv
import io
import re
import secrets
from datetime import timedelta

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Response, UploadFile

from .. import masters
from ..config import settings
from ..db import db
from ..security import admin_user, hash_password
from ..services import activate_membership, add_member_photo, checked_image, delete_member
from ..utils import (
    DEFAULT_SETTINGS, age_from_dob, completion, full, get_settings, has_paid, membership_info,
    new_id, notify, now, now_iso,
)
from .membership import plan_out
from .public import site_images, story_out, testimonial_out

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(admin_user)])


def member_row(u):
    return {
        "id": u["_id"], "profile_id": u.get("profile_id"), "name": u.get("name"), "gender": u.get("gender"),
        "age": age_from_dob(u.get("dob")), "email": u.get("email"), "mobile": u.get("mobile"),
        "city": u.get("city"), "state": u.get("state"), "religion": u.get("religion"), "caste": u.get("caste"),
        "status": u.get("status"), "verified": bool(u.get("verified")), "featured": bool(u.get("boost")),
        "hidden": bool(u.get("hidden")), "is_sample": bool(u.get("is_sample")),
        "membership": membership_info(u), "photo": u.get("primary_photo"), "completion": completion(u),
        "created_at": u.get("created_at"), "last_active": u.get("last_active"),
        "reject_reason": u.get("reject_reason"),
    }


# ---------- dashboard ----------

@router.get("/stats")
def stats():
    stamp = now()
    today = stamp.date().isoformat()
    month = today[:7]
    days = [(stamp - timedelta(days=i)).date().isoformat() for i in range(13, -1, -1)]
    per_day = {d: 0 for d in days}
    gender = {"male": 0, "female": 0}
    status = {"active": 0, "pending": 0, "rejected": 0, "blocked": 0}
    plan_split = {}
    paid_members = 0
    total = 0
    # Fine for tens of thousands of members; switch to an aggregation pipeline beyond that.
    for u in db.users.find({"role": "user"}, {"created_at": 1, "gender": 1, "status": 1, "membership": 1}):
        total += 1
        day = (u.get("created_at") or "")[:10]
        if day in per_day:
            per_day[day] += 1
        if u.get("gender") in gender:
            gender[u["gender"]] += 1
        if u.get("status") in status:
            status[u["status"]] += 1
        info = membership_info(u)
        plan_split[info["plan_name"]] = plan_split.get(info["plan_name"], 0) + 1
        if info["paid"]:
            paid_members += 1
    revenue_total = 0
    revenue_month = 0
    for p in db.payments.find({"status": "paid"}, {"amount": 1, "paid_at": 1}):
        revenue_total += int(p.get("amount") or 0)
        if (p.get("paid_at") or "")[:7] == month:
            revenue_month += int(p.get("amount") or 0)
    recent = db.users.find({"role": "user"}).sort("created_at", -1).limit(6)
    return {
        "total_members": total,
        "new_today": per_day.get(today, 0),
        "new_week": sum(per_day[d] for d in days[-7:]),
        "pending_approvals": status["pending"],
        "paid_members": paid_members,
        "revenue_month": revenue_month,
        "revenue_total": revenue_total,
        "open_reports": db.reports.count_documents({"status": "open"}),
        "open_enquiries": db.enquiries.count_documents({"status": "open"}),
        "pending_stories": db.stories.count_documents({"status": "pending"}),
        "interests_total": db.interests.count_documents({}),
        "interests_accepted": db.interests.count_documents({"status": "accepted"}),
        "sample_profiles": db.users.count_documents({"is_sample": True}),
        "sample_stories": db.stories.count_documents({"is_sample": True}),
        "sample_testimonials": db.testimonials.count_documents({"is_sample": True}),
        "registrations": [{"date": d, "count": per_day[d]} for d in days],
        "gender": gender,
        "status": status,
        "plans": plan_split,
        "recent": [member_row(u) for u in recent],
    }


# ---------- members ----------

def _member_query(q, status, plan, gender, sample):
    query = {"role": "user"}
    if q and q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"name": rx}, {"email": rx}, {"mobile": rx}, {"profile_id": rx}, {"city": rx}]
    if status in ("active", "pending", "rejected", "blocked"):
        query["status"] = status
    if gender in ("male", "female"):
        query["gender"] = gender
    if plan == "paid":
        query["membership.plan_code"] = {"$nin": [None, "free"]}
        query["membership.expires_at"] = {"$gt": now_iso()}
    elif plan == "free":
        query["$and"] = [{"$or": [
            {"membership.plan_code": {"$in": [None, "free"]}},
            {"membership.expires_at": {"$lte": now_iso()}},
        ]}]
    if sample == "yes":
        query["is_sample"] = True
    elif sample == "no":
        query["is_sample"] = {"$ne": True}
    return query


@router.get("/members")
def members(q: str = "", status: str = "", plan: str = "", gender: str = "", sample: str = "",
            page: int = 1, page_size: int = 20):
    query = _member_query(q, status, plan, gender, sample)
    total = db.users.count_documents(query)
    page_size = max(1, min(100, page_size))
    pages = max(1, -(-total // page_size))
    page = max(1, min(page, pages))
    rows = db.users.find(query).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size)
    return {"items": [member_row(u) for u in rows], "total": total, "page": page, "pages": pages}


@router.get("/members/export")
def export_members(q: str = "", status: str = "", plan: str = "", gender: str = "", sample: str = ""):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["Profile ID", "Name", "Gender", "Age", "Email", "Mobile", "City", "State", "Religion",
                "Community", "Status", "Verified", "Plan", "Plan expires", "Registered on", "Last active"])
    for u in db.users.find(_member_query(q, status, plan, gender, sample)).sort("created_at", -1):
        info = membership_info(u)
        w.writerow([
            u.get("profile_id"), u.get("name"), u.get("gender"), age_from_dob(u.get("dob")), u.get("email"),
            u.get("mobile"), u.get("city"), u.get("state"), u.get("religion"), u.get("caste"), u.get("status"),
            "Yes" if u.get("verified") else "No", info["plan_name"], (info.get("expires_at") or "")[:10],
            (u.get("created_at") or "")[:10], (u.get("last_active") or "")[:10],
        ])
    return Response(
        content="﻿" + out.getvalue(), media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="members.csv"'},
    )


def _member(member_id):
    u = db.users.find_one({"_id": member_id, "role": "user"})
    if not u:
        raise HTTPException(404, "Member not found.")
    return u


@router.get("/members/{member_id}")
def member_detail(member_id: str, admin=Depends(admin_user)):
    u = _member(member_id)
    payments = db.payments.find({"user_id": member_id}).sort("created_at", -1).limit(20)
    return {
        "member": member_row(u),
        "profile": full(u, admin),
        "dob": u.get("dob"),
        "payments": [payment_row(p, {member_id: u}) for p in payments],
        "reports_against": db.reports.count_documents({"profile_id": member_id}),
        "interests_sent": db.interests.count_documents({"from_id": member_id}),
        "interests_received": db.interests.count_documents({"to_id": member_id}),
    }


@router.patch("/members/{member_id}")
def update_member(member_id: str, payload: dict = Body(...)):
    u = _member(member_id)
    changes = {}
    if payload.get("status") in ("active", "pending", "rejected", "blocked"):
        changes["status"] = payload["status"]
        if payload["status"] == "rejected":
            changes["reject_reason"] = str(payload.get("reject_reason") or "").strip()[:300] or "Profile details need correction."
        else:
            changes["reject_reason"] = None
    if "verified" in payload:
        changes["verified"] = bool(payload["verified"])
    if "featured" in payload:
        changes["boost"] = 1 if payload["featured"] else 0
    if "hidden" in payload:
        changes["hidden"] = bool(payload["hidden"])
    if not changes:
        raise HTTPException(422, "Nothing to change.")
    db.users.update_one({"_id": member_id}, {"$set": changes})
    new_status = changes.get("status")
    if new_status and new_status != u.get("status"):
        if new_status == "active":
            notify(member_id, "approved", "Your profile is approved and now visible in search.", "/my")
        elif new_status == "rejected":
            notify(member_id, "rejected", f"Your profile needs changes before approval: {changes['reject_reason']}", "/my/profile")
    if changes.get("verified") and not u.get("verified"):
        notify(member_id, "verified", "Your profile now carries the Verified badge.", "/my")
    return member_row(db.users.find_one({"_id": member_id}))


@router.delete("/members/{member_id}")
def remove_member(member_id: str):
    _member(member_id)
    delete_member(member_id)
    return {"ok": True}


@router.post("/members/{member_id}/membership")
def grant_membership(member_id: str, payload: dict = Body(...)):
    """Activate a plan by hand, for cash / bank transfer / complimentary upgrades."""
    _member(member_id)
    if payload.get("plan_code") == "free":
        db.users.update_one({"_id": member_id}, {"$set": {"membership": {"plan_code": "free"}, "boost": 0}})
        return member_row(db.users.find_one({"_id": member_id}))
    plan = db.plans.find_one({"code": payload.get("plan_code")})
    if not plan:
        raise HTTPException(404, "Plan not found.")
    try:
        amount = int(payload.get("amount") if payload.get("amount") not in (None, "") else plan.get("price") or 0)
    except (TypeError, ValueError):
        raise HTTPException(422, "Amount must be a number.")
    stamp = now_iso()
    db.payments.insert_one({
        "_id": new_id(), "user_id": member_id, "plan_code": plan["code"], "plan_name": plan["name"],
        "amount": max(0, amount), "currency": "INR", "status": "paid", "gateway": "manual", "order_id": None,
        "gateway_payment_id": str(payload.get("note") or "").strip()[:120] or "Activated by admin",
        "created_at": stamp, "paid_at": stamp,
    })
    activate_membership(member_id, plan, source="manual")
    return member_row(db.users.find_one({"_id": member_id}))


@router.post("/members/{member_id}/reset-password")
def reset_password(member_id: str):
    _member(member_id)
    temp = secrets.token_urlsafe(8)
    db.users.update_one({"_id": member_id}, {"$set": {"password_hash": hash_password(temp), "must_change_password": True}})
    return {"temporary_password": temp}


@router.post("/members/{member_id}/photos")
async def add_photo_for_member(member_id: str, file: UploadFile = File(...)):
    """Add a profile photo on a member's behalf, for example when the family hands it over at the office."""
    u = _member(member_id)
    data = await file.read(settings.MAX_PHOTO_BYTES + 1)
    add_member_photo(u, data)
    return {"ok": True}


@router.delete("/members/{member_id}/photos/{photo_id}")
def remove_member_photo(member_id: str, photo_id: str):
    u = _member(member_id)
    photos = [p for p in (u.get("photos") or []) if p != photo_id]
    db.photos.delete_one({"_id": photo_id, "user_id": member_id})
    primary = u.get("primary_photo")
    if primary == photo_id:
        primary = photos[0] if photos else None
    db.users.update_one({"_id": member_id}, {"$set": {"photos": photos, "photo_count": len(photos), "primary_photo": primary}})
    notify(member_id, "photo", "One of your photos was removed because it did not follow our photo guidelines.", "/my/photos")
    return {"ok": True}


# ---------- plans ----------

def _clean_plan(payload, existing=None):
    p = dict(existing or {})
    name = str(payload.get("name", p.get("name") or "")).strip()[:40]
    if not name:
        raise HTTPException(422, "Give the plan a name.")
    try:
        p.update({
            "name": name,
            "tagline": str(payload.get("tagline", p.get("tagline") or "")).strip()[:80],
            "price": max(0, int(payload.get("price", p.get("price") or 0))),
            "duration_days": max(0, int(payload.get("duration_days", p.get("duration_days") or 0))),
            "contact_views": max(0, int(payload.get("contact_views", p.get("contact_views") or 0))),
            "sort": int(payload.get("sort", p.get("sort") or 0)),
        })
    except (TypeError, ValueError):
        raise HTTPException(422, "Price, duration and contact views must be whole numbers.")
    for flag in ("can_message", "featured_listing", "recommended", "active"):
        if flag in payload:
            p[flag] = bool(payload[flag])
    p.setdefault("active", True)
    if "features" in payload:
        feats = payload["features"]
        if isinstance(feats, str):
            feats = feats.split("\n")
        p["features"] = [str(f).strip()[:120] for f in feats if str(f).strip()][:10]
    p.setdefault("features", [])
    return p


@router.get("/plans")
def all_plans():
    return {"items": [plan_out(p) for p in db.plans.find({}).sort("sort", 1)]}


@router.post("/plans")
def create_plan(payload: dict = Body(...)):
    code = re.sub(r"[^a-z0-9]+", "-", str(payload.get("code") or payload.get("name") or "").strip().lower()).strip("-")[:30]
    if not code:
        raise HTTPException(422, "Give the plan a name.")
    plan = _clean_plan(payload)
    if plan["price"] <= 0 or plan["duration_days"] <= 0:
        raise HTTPException(422, "A paid plan needs a price and a duration in days.")
    if db.plans.find_one({"code": code}):
        # the same plan name can be sold for several durations (3, 6 and 12 months)
        code = f"{code}-{plan['duration_days']}"[:36]
        if db.plans.find_one({"code": code}):
            raise HTTPException(409, "A plan with this name and duration already exists.")
    plan.update({"_id": new_id(), "code": code})
    db.plans.insert_one(plan)
    return plan_out(plan)


@router.put("/plans/{code}")
def update_plan(code: str, payload: dict = Body(...)):
    existing = db.plans.find_one({"code": code})
    if not existing:
        raise HTTPException(404, "Plan not found.")
    plan = _clean_plan(payload, existing)
    if code == "free":
        plan.update({"price": 0, "duration_days": 0, "contact_views": 0, "can_message": False, "active": True})
    elif plan["price"] <= 0 or plan["duration_days"] <= 0:
        raise HTTPException(422, "A paid plan needs a price and a duration in days.")
    db.plans.update_one({"code": code}, {"$set": {k: v for k, v in plan.items() if k not in ("_id", "code")}})
    return plan_out(db.plans.find_one({"code": code}))


@router.delete("/plans/{code}")
def delete_plan(code: str):
    if code == "free":
        raise HTTPException(400, "The free plan cannot be deleted.")
    active = db.users.count_documents({"membership.plan_code": code, "membership.expires_at": {"$gt": now_iso()}})
    if active:
        raise HTTPException(400, f"{active} member(s) are on this plan. Turn it off instead of deleting it.")
    db.plans.delete_one({"code": code})
    return {"ok": True}


# ---------- payments ----------

def payment_row(p, people):
    u = people.get(p["user_id"]) or {}
    return {
        "id": p["_id"], "member_name": u.get("name") or "Deleted member", "profile_id": u.get("profile_id"),
        "member_id": p["user_id"] if u else None, "plan_name": p.get("plan_name"), "amount": int(p.get("amount") or 0),
        "status": p.get("status"), "gateway": p.get("gateway"), "reference": p.get("gateway_payment_id") or p.get("order_id"),
        "created_at": p.get("created_at"), "paid_at": p.get("paid_at"),
    }


@router.get("/payments")
def payments(status: str = "", page: int = 1, page_size: int = 25):
    query = {}
    if status in ("paid", "created", "failed"):
        query["status"] = status
    total = db.payments.count_documents(query)
    page_size = max(1, min(100, page_size))
    pages = max(1, -(-total // page_size))
    page = max(1, min(page, pages))
    rows = list(db.payments.find(query).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size))
    people = {u["_id"]: u for u in db.users.find({"_id": {"$in": [r["user_id"] for r in rows]}})}
    return {"items": [payment_row(p, people) for p in rows], "total": total, "page": page, "pages": pages}


# ---------- reports ----------

@router.get("/reports")
def reports(status: str = ""):
    query = {"status": status} if status in ("open", "resolved") else {}
    rows = list(db.reports.find(query).sort("created_at", -1).limit(200))
    ids = {r["reporter_id"] for r in rows} | {r["profile_id"] for r in rows}
    people = {u["_id"]: u for u in db.users.find({"_id": {"$in": list(ids)}})}

    def who(uid):
        u = people.get(uid)
        if not u:
            return {"id": None, "name": "Deleted member", "profile_id": None, "status": None}
        return {"id": uid, "name": u.get("name"), "profile_id": u.get("profile_id"), "status": u.get("status")}

    return {"items": [
        {"id": r["_id"], "reason": r["reason"], "details": r.get("details") or "", "status": r["status"],
         "admin_note": r.get("admin_note") or "", "created_at": r["created_at"],
         "reporter": who(r["reporter_id"]), "reported": who(r["profile_id"])}
        for r in rows
    ]}


@router.patch("/reports/{report_id}")
def update_report(report_id: str, payload: dict = Body(...)):
    r = db.reports.find_one({"_id": report_id})
    if not r:
        raise HTTPException(404, "Report not found.")
    changes = {"admin_note": str(payload.get("admin_note") or r.get("admin_note") or "").strip()[:500]}
    if payload.get("status") in ("open", "resolved"):
        changes["status"] = payload["status"]
    db.reports.update_one({"_id": report_id}, {"$set": changes})
    if payload.get("block_member"):
        db.users.update_one({"_id": r["profile_id"], "role": "user"}, {"$set": {"status": "blocked"}})
    return {"ok": True}


# ---------- success stories ----------

@router.get("/stories")
def all_stories():
    return {"items": [story_out(s) for s in db.stories.find({}).sort("created_at", -1).limit(200)]}


@router.post("/stories")
async def create_story(
    bride_name: str = Form(...), groom_name: str = Form(...), story: str = Form(...),
    city: str = Form(""), wedding_date: str = Form(""), file: UploadFile = File(None),
):
    """Add a success story from the admin panel, with an optional photo. It is published straight away."""
    bride, groom, text = bride_name.strip()[:60], groom_name.strip()[:60], story.strip()[:1500]
    if not bride or not groom or len(text) < 30:
        raise HTTPException(422, "Add both names and a few lines of the story.")
    photo_id = None
    if file is not None:
        data = await file.read(settings.MAX_PHOTO_BYTES + 1)
        if data:
            content_type = checked_image(data)
            photo_id = new_id()
            db.site_images.insert_one({"_id": photo_id, "slot": "story", "content_type": content_type, "data": data, "created_at": now_iso()})
    row = {
        "_id": new_id(), "bride_name": bride, "groom_name": groom, "wedding_date": wedding_date.strip()[:10] or None,
        "city": city.strip()[:40] or None, "story": text, "status": "published", "photo_id": photo_id,
        "submitted_by": None, "created_at": now_iso(),
    }
    db.stories.insert_one(row)
    return story_out(row)


@router.patch("/stories/{story_id}")
def update_story(story_id: str, payload: dict = Body(...)):
    if payload.get("status") not in ("published", "pending"):
        raise HTTPException(422, "Choose publish or unpublish.")
    res = db.stories.update_one({"_id": story_id}, {"$set": {"status": payload["status"]}})
    if not res.matched_count:
        raise HTTPException(404, "Story not found.")
    return {"ok": True}


@router.delete("/stories/{story_id}")
def delete_story(story_id: str):
    row = db.stories.find_one({"_id": story_id})
    if row and row.get("photo_id"):
        db.site_images.delete_one({"_id": row["photo_id"]})
    db.stories.delete_one({"_id": story_id})
    return {"ok": True}


# ---------- testimonials ----------

@router.get("/testimonials")
def all_testimonials():
    return {"items": [testimonial_out(t) for t in db.testimonials.find({}).sort("created_at", -1).limit(200)]}


@router.post("/testimonials")
def create_testimonial(payload: dict = Body(...)):
    name = str(payload.get("name") or "").strip()[:60]
    text = str(payload.get("text") or "").strip()[:600]
    if not name or len(text) < 20:
        raise HTTPException(422, "Add the person's name and at least a sentence of what they said.")
    row = {
        "_id": new_id(), "name": name, "place": str(payload.get("place") or "").strip()[:60], "text": text,
        "is_sample": False, "created_at": now_iso(),
    }
    db.testimonials.insert_one(row)
    return testimonial_out(row)


@router.delete("/testimonials/{testimonial_id}")
def delete_testimonial(testimonial_id: str):
    db.testimonials.delete_one({"_id": testimonial_id})
    return {"ok": True}


# ---------- enquiries ----------

@router.get("/enquiries")
def enquiries():
    rows = db.enquiries.find({}).sort("created_at", -1).limit(200)
    return {"items": [
        {"id": e["_id"], "name": e["name"], "email": e.get("email"), "mobile": e.get("mobile"),
         "message": e["message"], "status": e["status"], "created_at": e["created_at"]}
        for e in rows
    ]}


@router.patch("/enquiries/{enquiry_id}")
def update_enquiry(enquiry_id: str, payload: dict = Body(...)):
    if payload.get("status") not in ("open", "closed"):
        raise HTTPException(422, "Choose open or closed.")
    db.enquiries.update_one({"_id": enquiry_id}, {"$set": {"status": payload["status"]}})
    return {"ok": True}


# ---------- settings ----------

@router.get("/settings")
def read_settings():
    return get_settings()


@router.put("/settings")
def write_settings(payload: dict = Body(...)):
    changes = {}
    for key in ("site_name", "tagline", "support_email", "support_phone"):
        if key in payload:
            changes[key] = str(payload[key] or "").strip()[:120]
    for key in ("launch_free_mode", "require_approval"):
        if key in payload:
            changes[key] = bool(payload[key])
    for key, lo, hi in (("free_profile_views", 0, 1000), ("free_daily_interests", 0, 1000)):
        if key in payload:
            try:
                changes[key] = max(lo, min(hi, int(payload[key])))
            except (TypeError, ValueError):
                raise HTTPException(422, f"{key.replace('_', ' ').capitalize()} must be a whole number.")
    if "instagram_url" in payload:
        url = str(payload["instagram_url"] or "").strip()[:200]
        if url and not url.lower().startswith(("https://", "http://")):
            raise HTTPException(422, "The Instagram link must start with https://")
        changes["instagram_url"] = url
    if "site_name" in changes and not changes["site_name"]:
        changes["site_name"] = DEFAULT_SETTINGS["site_name"]
    if changes:
        db.settings.update_one({"_id": "site"}, {"$set": changes}, upsert=True)
    return get_settings()


# ---------- home page photos ----------

MAX_HERO_IMAGES = 6
MAX_INSTA_IMAGES = 9


@router.get("/site-images")
def list_site_images():
    return site_images()


@router.post("/site-images")
async def upload_site_image(slot: str = Form(...), file: UploadFile = File(...)):
    if slot not in ("hero", "journey", "insta"):
        raise HTTPException(422, "Choose where the photo goes.")
    data = await file.read(settings.MAX_PHOTO_BYTES + 1)
    content_type = checked_image(data)
    if slot == "hero" and db.site_images.count_documents({"slot": "hero"}) >= MAX_HERO_IMAGES:
        raise HTTPException(400, f"The slideshow can hold {MAX_HERO_IMAGES} photos. Remove one to add another.")
    if slot == "insta" and db.site_images.count_documents({"slot": "insta"}) >= MAX_INSTA_IMAGES:
        raise HTTPException(400, f"The Instagram row can hold {MAX_INSTA_IMAGES} photos. Remove one to add another.")
    if slot == "journey":
        db.site_images.delete_many({"slot": "journey"})
    db.site_images.insert_one({
        "_id": new_id(), "slot": slot, "content_type": content_type, "data": data, "created_at": now_iso(),
    })
    return site_images()


@router.delete("/site-images/{image_id}")
def delete_site_image(image_id: str):
    db.site_images.delete_one({"_id": image_id})
    return site_images()


# ---------- sample profiles ----------

@router.post("/sample-profiles")
def add_samples(payload: dict = Body(default={})):
    from ..seed import create_sample_profiles

    count = max(1, min(200, int(payload.get("count") or 36)))
    return {"created": create_sample_profiles(count), "total": db.users.count_documents({"is_sample": True})}


@router.delete("/sample-profiles")
def remove_samples():
    ids = [u["_id"] for u in db.users.find({"is_sample": True}, {"_id": 1})]
    for uid in ids:
        delete_member(uid)
    stories = list(db.stories.find({"is_sample": True}))
    for st in stories:
        if st.get("photo_id"):
            db.site_images.delete_one({"_id": st["photo_id"]})
    db.stories.delete_many({"is_sample": True})
    testimonials = db.testimonials.count_documents({"is_sample": True})
    db.testimonials.delete_many({"is_sample": True})
    return {"deleted": len(ids), "stories": len(stories), "testimonials": testimonials}


@router.get("/masters")
def read_masters():
    return masters.as_dict()
