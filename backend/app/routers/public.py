"""Public data: drop-down lists, home page, success stories, contact form."""
from fastapi import APIRouter, Body, Depends, HTTPException, Response

from .. import masters
from ..config import settings
from ..db import db
from ..security import current_user, optional_user
from ..utils import card, get_settings, match_details, new_id, now_iso
from ..validate import EMAIL_RE
from .membership import plan_out, razorpay_ready
from .profiles import REPORT_REASONS, base_query

router = APIRouter(prefix="/api", tags=["public"])


def story_out(s):
    return {
        "id": s["_id"], "bride_name": s["bride_name"], "groom_name": s["groom_name"],
        "wedding_date": s.get("wedding_date"), "city": s.get("city"), "story": s["story"],
        "status": s["status"], "created_at": s["created_at"],
        "photo": s.get("photo_id"), "is_sample": bool(s.get("is_sample")),
    }


def testimonial_out(t):
    return {
        "id": t["_id"], "name": t["name"], "place": t.get("place") or "", "text": t["text"],
        "is_sample": bool(t.get("is_sample")), "created_at": t["created_at"],
    }


@router.get("/meta")
def meta():
    return {
        "masters": masters.as_dict(),
        "settings": get_settings(),
        "report_reasons": REPORT_REASONS,
        "payments": {
            "razorpay": razorpay_ready(),
            "test_mode": bool(settings.PAYMENT_TEST_MODE and not razorpay_ready()),
        },
        "storage": "memory" if settings.USE_MOCK_DB else "mongodb",
        "trial_logins": bool(settings.SHOW_TRIAL_LOGINS),
    }


@router.get("/home")
def home(viewer=Depends(optional_user)):
    q = base_query(viewer)
    # paid "featured" profiles first, then profiles with a photo, then verified and recently active ones
    featured = list(db.users.find(q).sort([("boost", -1), ("photo_count", -1), ("verified", -1), ("last_active", -1)]).limit(8))
    stories = db.stories.find({"status": "published"}).sort("created_at", -1).limit(3)
    plans = db.plans.find({"active": {"$ne": False}}).sort("sort", 1)

    def featured_card(u):
        c = card(u, viewer)
        m = match_details(viewer, u) if viewer and u["_id"] != viewer["_id"] else None
        if m:
            c["match_percent"] = m["percent"]
        return c

    # cities with the most live profiles, for the quick finder on the home page
    counts = {}
    for u in db.users.find(q, {"city": 1}):
        if u.get("city"):
            counts[u["city"]] = counts.get(u["city"], 0) + 1
    cities = [c for c, _ in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:12]]
    return {
        "featured": [featured_card(u) for u in featured],
        "cities": cities,
        "stories": [story_out(s) for s in stories],
        "plans": [plan_out(p) for p in plans],
        "testimonials": [testimonial_out(t) for t in db.testimonials.find({}).sort("created_at", -1).limit(9)],
        "images": site_images(),
    }


def site_images():
    """Photos for the home page: hero slideshow, the How-it-works photo and the Instagram tiles."""
    out = {"hero": [], "journey": None, "insta": []}
    for img in db.site_images.find({}, {"slot": 1, "created_at": 1}).sort("created_at", 1):
        if img["slot"] in ("hero", "insta"):
            out[img["slot"]].append(img["_id"])
        elif img["slot"] == "journey":
            out["journey"] = img["_id"]
    return out


@router.get("/site-images/{image_id}")
def site_image(image_id: str):
    img = db.site_images.find_one({"_id": image_id})
    if not img:
        raise HTTPException(404, "Image not found.")
    return Response(
        content=bytes(img["data"]), media_type=img["content_type"],
        headers={"Cache-Control": "public, max-age=604800"},
    )


@router.get("/stories")
def stories():
    rows = db.stories.find({"status": "published"}).sort("created_at", -1).limit(60)
    return {"items": [story_out(s) for s in rows]}


@router.post("/stories")
def submit_story(payload: dict = Body(...), user=Depends(current_user)):
    bride = str(payload.get("bride_name") or "").strip()[:60]
    groom = str(payload.get("groom_name") or "").strip()[:60]
    text = str(payload.get("story") or "").strip()[:1500]
    if not bride or not groom or len(text) < 30:
        raise HTTPException(422, "Add both names and a few lines about how you met.")
    db.stories.insert_one({
        "_id": new_id(), "bride_name": bride, "groom_name": groom,
        "wedding_date": str(payload.get("wedding_date") or "")[:10] or None,
        "city": str(payload.get("city") or "").strip()[:40] or None,
        "story": text, "status": "pending", "submitted_by": user["_id"], "created_at": now_iso(),
    })
    return {"ok": True}


@router.post("/enquiries")
def enquiry(payload: dict = Body(...)):
    name = str(payload.get("name") or "").strip()[:60]
    email = str(payload.get("email") or "").strip()[:120]
    mobile = str(payload.get("mobile") or "").strip()[:20]
    message = str(payload.get("message") or "").strip()[:2000]
    if not name or len(message) < 10:
        raise HTTPException(422, "Add your name and a message of at least 10 characters.")
    if not mobile and not EMAIL_RE.match(email):
        raise HTTPException(422, "Add a mobile number or a valid email so we can reply.")
    db.enquiries.insert_one({
        "_id": new_id(), "name": name, "email": email, "mobile": mobile, "message": message,
        "status": "open", "created_at": now_iso(),
    })
    return {"ok": True}
