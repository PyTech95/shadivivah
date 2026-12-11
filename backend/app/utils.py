"""Shared helpers: time, ids, settings, serializers, matching."""
import uuid
from datetime import date, datetime, timedelta, timezone

from pymongo import ReturnDocument

from .db import db

DEFAULT_SETTINGS = {
    "site_name": "ShadiVivah.com",
    "tagline": "Rishte jo parivaar ko jodein",
    "support_email": "support@shadivivah.com",
    "support_phone": "",
    # Link to the business's Instagram page, shown with the Instagram photos on the home page.
    "instagram_url": "",
    # Free members can open this many full profiles in total; after that they need a paid plan.
    "free_profile_views": 10,
    # Interests a free member can send per day (0 = no limit).
    "free_daily_interests": 5,
    # Launch offer: while this is on, nobody hits the free limits and chat is open to all members.
    "launch_free_mode": False,
    # New profiles stay hidden from search until an admin approves them.
    "require_approval": True,
}


def now():
    return datetime.now(timezone.utc)


def now_iso():
    return now().isoformat()


def iso_in(days=0, hours=0):
    return (now() + timedelta(days=days, hours=hours)).isoformat()


def new_id():
    return uuid.uuid4().hex


def get_settings():
    doc = db.settings.find_one({"_id": "site"}) or {}
    out = dict(DEFAULT_SETTINGS)
    out.update({k: v for k, v in doc.items() if k in DEFAULT_SETTINGS})
    return out


def next_profile_id():
    c = db.counters.find_one_and_update(
        {"_id": "profile"}, {"$inc": {"seq": 1}}, upsert=True, return_document=ReturnDocument.AFTER
    )
    return f"SV{100000 + int(c['seq'])}"


# ---------- age ----------

def age_from_dob(dob):
    try:
        d = date.fromisoformat(dob)
    except Exception:
        return None
    t = date.today()
    return t.year - d.year - ((t.month, t.day) < (d.month, d.day))


def _years_ago(n):
    t = date.today()
    try:
        return t.replace(year=t.year - n)
    except ValueError:  # 29 Feb
        return t.replace(year=t.year - n, day=28)


def dob_range(age_min=None, age_max=None):
    """Mongo condition on the dob string for an age range (inclusive)."""
    cond = {}
    if age_min:
        cond["$lte"] = _years_ago(int(age_min)).isoformat()
    if age_max:
        cond["$gt"] = _years_ago(int(age_max) + 1).isoformat()
    return cond


# ---------- membership ----------

def has_paid(u):
    m = (u or {}).get("membership") or {}
    return bool(m.get("plan_code") and m["plan_code"] != "free" and (m.get("expires_at") or "") > now_iso())


def unlimited(u, s=None):
    s = s or get_settings()
    return bool(s["launch_free_mode"] or has_paid(u) or (u or {}).get("role") == "admin")


def membership_info(u):
    m = (u or {}).get("membership") or {}
    if has_paid(u):
        return {
            "plan_code": m["plan_code"],
            "plan_name": m.get("plan_name", m["plan_code"].title()),
            "paid": True,
            "started_at": m.get("started_at"),
            "expires_at": m.get("expires_at"),
            "contact_views_left": int(m.get("contact_views_left") or 0),
            "can_message": bool(m.get("can_message")),
        }
    return {
        "plan_code": "free", "plan_name": "Free", "paid": False, "started_at": None, "expires_at": None,
        "contact_views_left": 0, "can_message": False,
        "expired_plan": m.get("plan_name") if m.get("plan_code") not in (None, "free") else None,
    }


# ---------- relations ----------

def accepted_ids(viewer):
    """Ids of members whose interest with the viewer is accepted (either direction)."""
    if not viewer:
        return set()
    out = set()
    for i in db.interests.find({"status": "accepted", "$or": [{"from_id": viewer["_id"]}, {"to_id": viewer["_id"]}]}):
        out.add(i["to_id"] if i["from_id"] == viewer["_id"] else i["from_id"])
    return out


def blocked_ids(viewer):
    """Members the viewer blocked, and members who blocked the viewer."""
    if not viewer:
        return set()
    out = set()
    for b in db.blocks.find({"$or": [{"user_id": viewer["_id"]}, {"blocked_id": viewer["_id"]}]}):
        out.add(b["blocked_id"] if b["user_id"] == viewer["_id"] else b["user_id"])
    return out


def interest_between(a_id, b_id):
    return db.interests.find_one({"$or": [{"from_id": a_id, "to_id": b_id}, {"from_id": b_id, "to_id": a_id}]})


# ---------- serializers ----------

def short_name(name):
    parts = (name or "").split()
    if len(parts) <= 1:
        return name or ""
    return f"{parts[0]} {parts[-1][0]}."


def photo_visible(target, viewer, accepted=False):
    if viewer and (viewer["_id"] == target["_id"] or viewer.get("role") == "admin"):
        return True
    rule = (target.get("privacy") or {}).get("photo", "all")
    if rule == "members":
        return viewer is not None
    if rule == "accepted":
        return bool(accepted)
    return True


VEG_DIETS = ("Vegetarian", "Jain", "Vegan")


def lifestyle_tags(u):
    """Short lifestyle labels for a profile: two worked out from the smoking and diet answers, the rest chosen by the member."""
    tags = []
    if u.get("smoke") == "No":
        tags.append("Non-smoker")
    if u.get("diet") in VEG_DIETS:
        tags.append("Vegetarian")
    for t in u.get("interests") or []:
        if t not in tags:
            tags.append(t)
    return tags


def card(u, viewer=None, accepted=frozenset()):
    """Short version of a profile, used in lists."""
    show_photo = photo_visible(u, viewer, u["_id"] in accepted)
    primary = u.get("primary_photo")
    return {
        "id": u["_id"],
        "profile_id": u.get("profile_id"),
        "name": u.get("name", "") if viewer else short_name(u.get("name", "")),
        "gender": u.get("gender"),
        "age": age_from_dob(u.get("dob")),
        "height_cm": u.get("height_cm"),
        "marital_status": u.get("marital_status"),
        "religion": u.get("religion"),
        "caste": u.get("caste"),
        "mother_tongue": u.get("mother_tongue"),
        "city": u.get("city"),
        "state": u.get("state"),
        "education": u.get("education"),
        "profession": u.get("profession"),
        "annual_income": u.get("annual_income"),
        "verified": bool(u.get("verified")),
        "premium": has_paid(u),
        "featured": bool(u.get("featured")),
        "is_sample": bool(u.get("is_sample")),
        "photo": primary if (primary and show_photo) else None,
        "photo_locked": bool(primary) and not show_photo,
        "last_active": u.get("last_active"),
        "about_short": (u.get("about") or "")[:160],
        "profile_for": u.get("profile_for"),
        "lifestyle": lifestyle_tags(u),
        "prompt": (u.get("ideal_sunday") or "")[:200],
    }


EXTRA_FIELDS = [
    "sub_caste", "gotra", "manglik", "education_detail", "employed_in", "company", "diet", "smoke", "drink",
    "about", "father_occupation", "mother_occupation", "brothers", "sisters", "family_type", "family_values",
    "family_status", "family_city", "birth_time", "birth_place", "rashi", "created_at",
    "interests", "ideal_sunday", "looking_for",
]


def full(u, viewer=None, accepted=frozenset()):
    d = card(u, viewer, accepted)
    for k in EXTRA_FIELDS:
        d[k] = u.get(k)
    d["partner"] = u.get("partner") or {}
    show_photo = photo_visible(u, viewer, u["_id"] in accepted)
    d["photos"] = list(u.get("photos") or []) if show_photo else []
    return d


COMPLETION_FIELDS = [
    "height_cm", "marital_status", "religion", "caste", "mother_tongue", "state", "city", "education",
    "profession", "annual_income", "diet", "about", "father_occupation", "mother_occupation", "family_type",
    "primary_photo", "partner",
]


def completion(u):
    done = 0
    for k in COMPLETION_FIELDS:
        v = u.get(k)
        if v not in (None, "", [], {}):
            done += 1
    return round(100 * done / len(COMPLETION_FIELDS))


MATCH_GROUPS = ["Lifestyle and daily habits", "City and work", "Family and cultural values", "Age and height"]


def match_details(viewer, t):
    """How well profile t fits the viewer.

    Each check is either one of the viewer's stated partner preferences, or something the two profiles
    have in common where no preference was stated. Checks are grouped so the profile page can show a
    short breakdown; the percentage is simply the share of checks that pass.
    """
    v = viewer or {}
    if v.get("role") != "user":
        return None
    p = v.get("partner") or {}
    checks = []

    def add(group, label, ok):
        checks.append({"group": MATCH_GROUPS[group], "label": label, "ok": bool(ok)})

    def same(key):
        return v.get(key) and t.get(key) and v.get(key) == t.get(key)

    def both(key):
        return v.get(key) not in (None, "") and t.get(key) not in (None, "")

    # lifestyle and daily habits
    if p.get("diet"):
        add(0, "Diet", t.get("diet") in p["diet"])
    elif both("diet"):
        add(0, "Diet", (v["diet"] in VEG_DIETS) == (t["diet"] in VEG_DIETS))
    if both("smoke"):
        add(0, "Smoking", same("smoke"))
    if both("drink"):
        add(0, "Drinking", same("drink"))
    mine, theirs = lifestyle_tags(v), lifestyle_tags(t)
    common = [x for x in mine if x in theirs]
    if v.get("interests") and t.get("interests"):
        add(0, "Shared interests", any(x in t["interests"] for x in v["interests"]))

    # city and work
    if p.get("state"):
        add(1, "State", t.get("state") in p["state"])
    elif both("state"):
        add(1, "Same state", same("state"))
    for key, label in (("education", "Education"), ("profession", "Profession")):
        if p.get(key):
            add(1, label, t.get(key) in p[key])
    if p.get("income_min"):
        add(1, "Income", (t.get("annual_income") or 0) >= p["income_min"])

    # family and cultural values
    if p.get("religion"):
        add(2, "Religion", t.get("religion") in p["religion"])
    elif both("religion"):
        add(2, "Religion", same("religion"))
    if p.get("caste"):
        add(2, "Community", t.get("caste") in p["caste"])
    if p.get("mother_tongue"):
        add(2, "Mother tongue", t.get("mother_tongue") in p["mother_tongue"])
    elif both("mother_tongue"):
        add(2, "Mother tongue", same("mother_tongue"))
    if p.get("marital_status"):
        add(2, "Marital status", t.get("marital_status") in p["marital_status"])
    if p.get("manglik") and p["manglik"] != "Any":
        add(2, "Manglik", t.get("manglik") == p["manglik"])
    if both("family_values"):
        add(2, "Family values", same("family_values"))

    # age and height
    age = age_from_dob(t.get("dob")) or 0
    if p.get("age_min") or p.get("age_max"):
        add(3, "Age", (not p.get("age_min") or age >= p["age_min"]) and (not p.get("age_max") or age <= p["age_max"]))
    if p.get("height_min") or p.get("height_max"):
        h = t.get("height_cm") or 0
        add(3, "Height", (not p.get("height_min") or h >= p["height_min"]) and (not p.get("height_max") or h <= p["height_max"]))

    if not checks:
        return None
    groups = []
    for name in MATCH_GROUPS:
        part = [c for c in checks if c["group"] == name]
        if part:
            groups.append({"label": name, "percent": round(100 * sum(1 for c in part if c["ok"]) / len(part)), "ok": sum(1 for c in part if c["ok"]), "total": len(part)})
    return {
        "percent": round(100 * sum(1 for c in checks if c["ok"]) / len(checks)),
        "checks": checks, "groups": groups, "common": common,
    }


def notify(user_id, kind, text, link=""):
    db.notifications.insert_one({
        "_id": new_id(), "user_id": user_id, "kind": kind, "text": text, "link": link,
        "read": False, "created_at": now_iso(),
    })


def find_member(ident):
    """Look a member up by internal id or public profile id (SV100123)."""
    u = db.users.find_one({"_id": ident})
    if not u and ident:
        u = db.users.find_one({"profile_id": ident.upper()})
    return u
