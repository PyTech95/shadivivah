"""First-run data: site settings, membership plans, the admin account, and optional sample profiles.

Sample profiles are invented people, tagged is_sample=True and shown with a "Sample" label on the
site. Delete them from Admin > Settings before the public launch.
"""
import random
import secrets
from datetime import date, timedelta
from pathlib import Path

from . import masters as M
from .config import settings
from .db import db
from .security import hash_password
from .utils import DEFAULT_SETTINGS, iso_in, new_id, next_profile_id, now, now_iso

def _paid(code, name, tagline, months, price, contacts, sort, recommended=False, assisted=False):
    feats = [
        "Open unlimited profiles",
        "Unlimited interests and chat with accepted matches",
        f"See mobile and email of {contacts} members",
        "Profile shown higher in search",
    ]
    if assisted:
        feats = [
            "Everything in ShadiVivah Pro",
            f"See mobile and email of {contacts} members",
            "A relationship manager from our team",
            "Help with shortlisting and family introductions",
        ]
    return {
        "code": code, "name": name, "tagline": tagline, "price": price, "duration_days": months * 30 + (5 if months == 12 else 0),
        "contact_views": contacts, "can_message": True, "featured_listing": True, "recommended": recommended,
        "active": True, "sort": sort, "features": feats,
    }


# Starting plans. Names, prices and what each plan includes are placeholders to edit in Admin > Plans.
# Two paid plans, each sold for 3, 6 and 12 months; the Membership page shows one duration at a time.
DEFAULT_PLANS = [
    {
        "code": "free", "name": "Free", "tagline": "Create a profile and explore matches", "price": 0, "duration_days": 0,
        "contact_views": 0, "can_message": False, "featured_listing": False, "recommended": False, "active": True, "sort": 0,
        "features": [
            "Create your profile with photos",
            "Search with every lifestyle and family filter",
            "Open a limited number of full profiles",
            "Send interests every day",
        ],
    },
    _paid("pro-3", "ShadiVivah Pro", "Best for an active, self-managed search", 3, 2499, 20, 1),
    _paid("pro-6", "ShadiVivah Pro", "Best for an active, self-managed search", 6, 3799, 45, 2, recommended=True),
    _paid("pro-12", "ShadiVivah Pro", "Best for an active, self-managed search", 12, 5999, 100, 3),
    _paid("assisted-3", "Pro+ Assisted", "Personal help from our team for you and your family", 3, 5999, 45, 4, assisted=True),
    _paid("assisted-6", "Pro+ Assisted", "Personal help from our team for you and your family", 6, 8999, 90, 5, assisted=True),
    _paid("assisted-12", "Pro+ Assisted", "Personal help from our team for you and your family", 12, 14999, 200, 6, assisted=True),
]


def ensure_defaults():
    if not db.settings.find_one({"_id": "site"}):
        db.settings.insert_one({"_id": "site", **DEFAULT_SETTINGS})
    if db.plans.count_documents({}) == 0:
        for p in DEFAULT_PLANS:
            db.plans.insert_one({"_id": new_id(), **p})
    if not db.users.find_one({"role": "admin"}):
        password = settings.ADMIN_PASSWORD
        generated = False
        if not password:
            if settings.USE_MOCK_DB:
                password = "Admin@12345"
            else:
                password = secrets.token_urlsafe(12)
                generated = True
        stamp = now_iso()
        db.users.insert_one({
            "_id": new_id(), "role": "admin", "status": "active", "name": "Site Admin",
            "email": settings.ADMIN_EMAIL, "password_hash": hash_password(password),
            "created_at": stamp, "last_active": stamp,
        })
        if generated:
            print("=" * 68)
            print(" Admin account created")
            print(f"   email:    {settings.ADMIN_EMAIL}")
            print(f"   password: {password}")
            print(" Log in and change this password. It is shown only this once.")
            print("=" * 68)


# ---------- sample profiles ----------

NAMES = {
    "Hindu": {
        "female": ["Ananya", "Priya", "Neha", "Pooja", "Shreya", "Kavya", "Ritu", "Sneha", "Aditi", "Nidhi",
                   "Swati", "Megha", "Pallavi", "Shivani", "Tanvi", "Divya", "Garima", "Khushboo"],
        "male": ["Rahul", "Amit", "Rohit", "Vikas", "Ankit", "Saurabh", "Manish", "Abhishek", "Nikhil", "Gaurav",
                 "Deepak", "Akash", "Varun", "Harsh", "Sumit", "Prateek", "Mayank", "Kunal"],
    },
    "Muslim": {
        "female": ["Ayesha", "Sana", "Zoya", "Nida", "Sara", "Hina"],
        "male": ["Imran", "Faisal", "Arif", "Sameer", "Zaid", "Adil"],
    },
    "Sikh": {
        "female": ["Harpreet", "Simran", "Jasleen", "Navneet", "Gurleen"],
        "male": ["Gurpreet", "Harman", "Jaspreet", "Manpreet", "Amandeep"],
    },
    "Christian": {
        "female": ["Anita", "Sharon", "Maria", "Riya"],
        "male": ["Kevin", "Joel", "Alan", "Rohan"],
    },
}
NAMES["Jain"] = NAMES["Hindu"]

FAMILIES = {
    "Hindu": [("Sharma", "Brahmin"), ("Mishra", "Brahmin"), ("Tiwari", "Brahmin"), ("Pandey", "Brahmin"),
              ("Chauhan", "Rajput"), ("Rathore", "Rajput"), ("Agarwal", "Agarwal"), ("Goyal", "Agarwal"),
              ("Srivastava", "Kayastha"), ("Saxena", "Kayastha"), ("Yadav", "Yadav"), ("Kapoor", "Khatri"),
              ("Malhotra", "Khatri"), ("Gupta", "Gupta"), ("Patel", "Patel")],
    "Muslim": [("Khan", "Pathan"), ("Ansari", "Ansari"), ("Siddiqui", "Sheikh"), ("Qureshi", "Qureshi")],
    "Sikh": [("Sandhu", "Jat"), ("Gill", "Jat"), ("Bedi", "Khatri")],
    "Christian": [("D'Souza", "Catholic"), ("Fernandes", "Catholic")],
    "Jain": [("Jain", "Digambar"), ("Jain", "Shwetambar")],
}

RELIGION_WEIGHTS = [("Hindu", 68), ("Muslim", 12), ("Sikh", 8), ("Jain", 7), ("Christian", 5)]

STATE_WEIGHTS = [
    ("Bihar", 22), ("Uttar Pradesh", 22), ("Delhi", 12), ("Jharkhand", 8), ("Madhya Pradesh", 8),
    ("Rajasthan", 7), ("Haryana", 6), ("Maharashtra", 6), ("Punjab", 4), ("Gujarat", 3), ("West Bengal", 2),
]

TONGUES = {
    "Bihar": ["Hindi", "Hindi", "Bhojpuri", "Maithili"], "Punjab": ["Punjabi"], "Maharashtra": ["Marathi", "Hindi"],
    "Gujarat": ["Gujarati"], "West Bengal": ["Bengali", "Hindi"], "Rajasthan": ["Hindi", "Rajasthani"],
    "Haryana": ["Hindi", "Haryanvi"], "Delhi": ["Hindi", "Hindi", "Punjabi"],
}

CAREERS = [
    ("B.Tech / B.E.", "Software professional", "Private sector", (4, 7)),
    ("MCA", "Software professional", "Private sector", (3, 6)),
    ("M.Tech / M.E.", "Engineer", "Private sector", (4, 6)),
    ("MBA / PGDM", "Sales / Marketing", "Private sector", (3, 6)),
    ("MBBS", "Doctor", "Private sector", (5, 7)),
    ("B.Ed", "Teacher / Professor", "Government / PSU", (2, 4)),
    ("M.Sc", "Teacher / Professor", "Private sector", (2, 4)),
    ("CA / CS", "Chartered accountant", "Private sector", (4, 7)),
    ("B.Com", "Banking professional", "Private sector", (2, 5)),
    ("LLB", "Lawyer", "Self employed", (2, 5)),
    ("M.A.", "Government employee", "Government / PSU", (3, 5)),
    ("B.Sc", "Nurse / Healthcare", "Private sector", (2, 3)),
    ("BBA", "Business owner", "Business", (3, 7)),
    ("B.A.", "Government employee", "Government / PSU", (2, 4)),
]

FATHERS = ["Retired government employee", "Businessman", "Farmer", "Teacher", "Bank manager", "Private job", "Shop owner"]
MOTHERS = ["Homemaker", "Homemaker", "Homemaker", "Teacher", "Government employee"]

ABOUT_SELF = [
    "I work as {job} in {city}. Family comes first for me, and I like a simple, honest life. Looking for a partner who respects both families and wants to grow together.",
    "Born and brought up in {city}. I enjoy my work as {job}, and in free time I like travelling, music and cooking. I want a partner who is caring, educated and close to family.",
    "I am {job} based in {city}. I believe in mutual respect and clear communication. My family is supportive and we are looking for a like-minded match.",
]
ABOUT_PARENT = [
    "We are looking for a suitable match for our {child}. {pron} works as {job} in {city}, is well mannered and family oriented. We are a close family with traditional values.",
    "Profile created by family. Our {child} is {job} in {city}, down to earth and responsible. We want a well-educated match from a good family.",
]


def _a(job):
    job = job.lower()
    return ("an " if job[0] in "aeiou" else "a ") + job


def _weighted(rng, pairs):
    total = sum(w for _, w in pairs)
    pick = rng.uniform(0, total)
    for value, w in pairs:
        pick -= w
        if pick <= 0:
            return value
    return pairs[-1][0]


SUNDAYS = [
    "A slow breakfast with family, then a long walk and a good cup of chai.",
    "Morning run, home-cooked lunch and an evening with a book.",
    "Temple in the morning, cricket with cousins and dinner out with friends.",
    "Trying a new recipe, calling my parents and planning the next trip.",
    "A drive out of the city with music on and no fixed plan.",
    "Yoga at sunrise, the weekly market and cooking for everyone at home.",
    "Sleeping in, a movie with my sister and street food in the evening.",
    "Football with friends in the morning and a quiet evening at home.",
]
LOOKING_FOR = [
    "Someone kind and curious, who values both a career and a warm family life.",
    "A partner who is honest, easy to talk to and close to their family.",
    "Someone grounded and ambitious, with respect for both our families.",
    "A person with a sense of humour who likes simple things and good conversation.",
    "An understanding partner to share responsibilities, travel and everyday life with.",
    "Someone who is settled in their work, caring and open to living in any city.",
]


def _lifestyle(n, gender):
    r = random.Random(f"lifestyle-{n}-{gender}")
    return {
        "interests": r.sample(M.INTERESTS, r.choice([2, 2, 3, 3, 4])),
        "ideal_sunday": r.choice(SUNDAYS),
        "looking_for": r.choice(LOOKING_FOR),
    }


def _sample_user(rng, n, gender):
    religion = _weighted(rng, RELIGION_WEIGHTS)
    first = rng.choice(NAMES[religion][gender])
    surname, caste = rng.choice(FAMILIES[religion])
    state = "Punjab" if religion == "Sikh" and rng.random() < 0.6 else _weighted(rng, STATE_WEIGHTS)
    city = rng.choice(M.STATES[state])
    tongue = "Punjabi" if religion == "Sikh" else ("Urdu" if religion == "Muslim" and rng.random() < 0.5 else rng.choice(TONGUES.get(state, ["Hindi"])))
    education, job, employed_in, (inc_lo, inc_hi) = rng.choice(CAREERS)
    age = rng.randint(22, 31) if gender == "female" else rng.randint(24, 35)
    dob = date.today() - timedelta(days=age * 365 + rng.randint(30, 330))
    by_parent = rng.random() < 0.3
    child = "daughter" if gender == "female" else "son"
    if by_parent:
        about = rng.choice(ABOUT_PARENT).format(child=child, pron="She" if gender == "female" else "He", job=_a(job), city=city)
    else:
        about = rng.choice(ABOUT_SELF).format(job=_a(job), city=city)
    if religion == "Jain":
        diet = rng.choice(["Jain", "Vegetarian"])
    elif religion == "Hindu":
        diet = rng.choice(["Vegetarian", "Vegetarian", "Non-vegetarian", "Eggetarian"])
    else:
        diet = rng.choice(["Non-vegetarian", "Non-vegetarian", "Vegetarian"])
    created = now() - timedelta(days=rng.choice([0, 0, 1, 1, 2, 3, 4, 5, 6, 8, 10, 12, 20, 35, 50]), hours=rng.randint(0, 20))
    last_active = min(now(), created + timedelta(days=rng.randint(0, 6), hours=rng.randint(1, 20)))
    membership = {"plan_code": "free"}
    boost = 0
    roll = rng.random()
    if roll < 0.08:
        membership = {"plan_code": "assisted-12", "plan_name": "Pro+ Assisted", "started_at": now_iso(), "expires_at": iso_in(days=300), "contact_views_left": 200, "can_message": True, "source": "sample"}
        boost = 1
    elif roll < 0.22:
        membership = {"plan_code": "pro-6", "plan_name": "ShadiVivah Pro", "started_at": now_iso(), "expires_at": iso_in(days=150), "contact_views_left": 45, "can_message": True, "source": "sample"}
    return {
        "_id": new_id(), "profile_id": next_profile_id(), "role": "user", "status": "active",
        "verified": rng.random() < 0.6, "is_sample": True,
        "email": f"sample{n}-{secrets.token_hex(3)}@example.com", "mobile": f"00000{n % 100000:05d}",
        "password_hash": "!",  # not a valid hash: nobody can log in as a sample profile
        "name": f"{first} {surname}", "gender": gender, "dob": dob.isoformat(),
        "profile_for": (child.title() if by_parent else "Self"),
        "height_cm": rng.randint(150, 168) if gender == "female" else rng.randint(165, 185),
        "marital_status": "Never married" if rng.random() < 0.88 else rng.choice(["Divorced", "Widowed"]),
        "religion": religion, "caste": caste, "mother_tongue": tongue,
        "manglik": rng.choice(["No", "No", "Yes", "Anshik (partial)", "Don't know"]) if religion in ("Hindu", "Jain") else None,
        "state": state, "city": city, "education": education, "profession": job, "employed_in": employed_in,
        "annual_income": rng.randint(inc_lo, inc_hi), "diet": diet, "smoke": "No", "drink": rng.choice(["No", "No", "Occasionally"]),
        "about": about, "father_occupation": rng.choice(FATHERS), "mother_occupation": rng.choice(MOTHERS),
        "brothers": rng.randint(0, 2), "sisters": rng.randint(0, 2), "family_type": rng.choice(M.FAMILY_TYPE),
        "family_values": rng.choice(M.FAMILY_VALUES), "family_status": rng.choice(M.FAMILY_STATUS), "family_city": city,
        "partner": {
            "age_min": age if gender == "female" else max(18, age - 6),
            "age_max": age + 6 if gender == "female" else age,
            "height_min": None, "height_max": None, "income_min": None, "manglik": "Any",
            "marital_status": ["Never married"], "religion": [religion], "caste": [], "mother_tongue": [],
            "education": [], "profession": [], "state": [], "diet": [], "about_partner": None,
        },
        "photos": [], "primary_photo": None, "photo_count": 0,
        "privacy": {"photo": "all", "contact": "premium"}, "hidden": False, "boost": boost,
        "membership": membership, "created_at": created.isoformat(), "last_active": last_active.isoformat(),
        **_lifestyle(n, gender),
    }


def create_sample_profiles(count=36):
    start = db.users.count_documents({"is_sample": True})
    rng = random.Random(2027 + start)
    made = 0
    for i in range(count):
        n = start + i + 1
        db.users.insert_one(_sample_user(rng, n, "female" if i % 2 == 0 else "male"))
        made += 1
    attach_sample_portraits()
    return made


# ---------- default pictures ----------
# backend/app/default_images holds the pictures that ship with the site:
#   hero-1.jpg, hero-2.jpg ...   banner slideshow on the home page
#   journey.jpg                   picture beside "How it works"
#   sample-bride-*.jpg, sample-groom-*.jpg   portraits for sample profiles (AI-generated, not real people)
IMAGE_DIR = Path(__file__).resolve().parent / "default_images"


def _defaults_flag(key):
    return bool((db.settings.find_one({"_id": "defaults"}) or {}).get(key))


def _set_defaults_flag(key):
    db.settings.update_one({"_id": "defaults"}, {"$set": {key: True}}, upsert=True)


def load_default_site_images():
    """Copy the bundled home page pictures into the database, once. The admin can remove or replace them later."""
    if _defaults_flag("site_images_loaded") or not IMAGE_DIR.is_dir():
        return
    stamp = now()
    files = sorted(IMAGE_DIR.glob("hero-*.jpg"))[:6] + sorted(IMAGE_DIR.glob("journey.jpg")) + sorted(IMAGE_DIR.glob("insta-*.jpg"))[:9]
    for i, f in enumerate(files):
        slot = "journey" if f.name == "journey.jpg" else ("insta" if f.name.startswith("insta-") else "hero")
        db.site_images.insert_one({
            "_id": new_id(), "slot": slot, "content_type": "image/jpeg",
            "data": f.read_bytes(), "created_at": (stamp + timedelta(milliseconds=i)).isoformat(),
        })
    _set_defaults_flag("site_images_loaded")


# Placeholder stories and testimonials. They are invented, tagged is_sample and shown with a "Sample" label,
# so nobody mistakes them for real customers. Replace them with real ones before launch.
SAMPLE_STORIES = [
    ("Neha", "Rohit", "Patna", "story-1.jpg",
     "Both our families shortlisted each other in the same week. After two video calls and one long lunch in Patna, everyone said yes. We were married four months later."),
    ("Simran", "Arjun", "Lucknow", "story-2.jpg",
     "My father created my profile and showed me Arjun's on the second day. Our parents spoke first, then we did. Seeing the family details up front made the decision easy for both sides."),
]
SAMPLE_TESTIMONIALS = [
    ("Mother of a bride", "Patna", "I made my daughter's profile myself in ten minutes. The filters showed families from our own community and city, which saved us weeks of asking around."),
    ("Groom", "Lucknow", "I liked that I could keep my phone number hidden until we had accepted each other's interest. It felt safe and respectful."),
    ("Father of a groom", "Ranchi", "Every profile shows family background clearly. We spoke to three families and found the right match for our son."),
]


def create_sample_content():
    if _defaults_flag("sample_content_loaded"):
        return
    stamp = now()
    for i, (bride, groom, city, photo, text) in enumerate(SAMPLE_STORIES):
        photo_id = None
        f = IMAGE_DIR / photo
        if f.is_file():
            photo_id = new_id()
            db.site_images.insert_one({"_id": photo_id, "slot": "story", "content_type": "image/jpeg", "data": f.read_bytes(), "created_at": now_iso()})
        db.stories.insert_one({
            "_id": new_id(), "bride_name": bride, "groom_name": groom, "wedding_date": None, "city": city, "story": text,
            "status": "published", "photo_id": photo_id, "is_sample": True, "submitted_by": None,
            "created_at": (stamp + timedelta(milliseconds=i)).isoformat(),
        })
    for i, (name, place, text) in enumerate(SAMPLE_TESTIMONIALS):
        db.testimonials.insert_one({
            "_id": new_id(), "name": name, "place": place, "text": text, "is_sample": True,
            "created_at": (stamp + timedelta(milliseconds=i)).isoformat(),
        })
    _set_defaults_flag("sample_content_loaded")


def attach_sample_portraits():
    """Give sample profiles the bundled portraits, one profile per picture.

    A file name may carry a religion, as in sample-groom-sikh-1.jpg: that picture only goes on a sample
    profile of that religion, so a man in a turban is not shown on a profile that says Hindu or Muslim.
    Profiles that get a picture are moved to the top of "recently active" so the home page shows them.
    """
    if not IMAGE_DIR.is_dir():
        return
    for gender, pattern in (("female", "sample-bride-*.jpg"), ("male", "sample-groom-*.jpg")):
        files = sorted(IMAGE_DIR.glob(pattern))
        # pictures tied to a religion choose first, so the plain ones do not take their profile
        files.sort(key=lambda f: len(f.stem.split("-")) < 4)
        for f in files:
            if db.users.find_one({"sample_portrait": f.name}):
                continue
            parts = f.stem.split("-")
            q = {"is_sample": True, "gender": gender, "photo_count": 0, "email": {"$regex": "^sample"}, "marital_status": "Never married"}
            if len(parts) == 4:
                q["religion"] = parts[2].title()
            else:
                q["religion"] = "Hindu"
            u = db.users.find_one(q)
            if not u:
                continue
            pid = new_id()
            db.photos.insert_one({"_id": pid, "user_id": u["_id"], "content_type": "image/jpeg", "data": f.read_bytes(), "created_at": now_iso()})
            db.users.update_one({"_id": u["_id"]}, {"$set": {
                "photos": [pid], "primary_photo": pid, "photo_count": 1, "sample_portrait": f.name,
                "verified": True, "last_active": now_iso(),
            }})


def create_demo_member():
    """A ready-made member login for trying the site (only used with the in-memory database)."""
    if db.users.find_one({"email": "demo@shadivivah.com"}):
        return
    rng = random.Random(7)
    u = _sample_user(rng, 99999, "male")
    u.update({
        "email": "demo@shadivivah.com", "mobile": "0000099999", "password_hash": hash_password(settings.DEMO_PASSWORD),
        "name": "Aarav Verma", "religion": "Hindu", "caste": "Kayastha", "mother_tongue": "Hindi",
        "state": "Bihar", "city": "Patna", "family_city": "Patna", "profile_for": "Self", "verified": True,
        "education": "B.Tech / B.E.", "profession": "Software professional", "employed_in": "Private sector",
        "annual_income": 5, "membership": {"plan_code": "free"}, "boost": 0,
        "dob": (date.today() - timedelta(days=28 * 365 + 120)).isoformat(),
        "about": "I work as a software professional in Patna. I like travelling, cricket and spending time with family. Looking for an educated, understanding partner.",
        "interests": ["Fitness & outdoors", "Travel", "Design & Tech"], "smoke": "No", "diet": "Vegetarian",
        "ideal_sunday": "Morning run by the Ganga, filter coffee and cooking lunch with family.",
        "looking_for": "Someone kind and curious, who values both a career and a warm family life.",
    })
    u["partner"].update({"age_min": 23, "age_max": 28, "religion": ["Hindu"], "marital_status": ["Never married"]})
    db.users.insert_one(u)
    stamp = now_iso()
    brides = list(db.users.find({"is_sample": True, "gender": "female", "religion": "Hindu"}).limit(6))
    for i, b in enumerate(brides[:4]):
        db.interests.insert_one({
            "_id": new_id(), "from_id": b["_id"], "to_id": u["_id"], "status": "accepted" if i == 0 else "pending",
            "message": "" if i else "Hello, our family liked your profile.", "created_at": stamp,
            "responded_at": stamp if i == 0 else None,
        })
        db.profile_views.insert_one({"_id": new_id(), "viewer_id": b["_id"], "profile_id": u["_id"], "created_at": stamp, "last_at": stamp})
    if brides:
        first = brides[0]
        conv = "|".join(sorted([u["_id"], first["_id"]]))
        db.messages.insert_one({
            "_id": new_id(), "conv": conv, "from_id": first["_id"], "to_id": u["_id"],
            "text": "Namaste! Thank you for accepting. Can our families talk this weekend?", "read": False, "created_at": stamp,
        })
    db.notifications.insert_one({
        "_id": new_id(), "user_id": u["_id"], "kind": "interest", "text": "You have 3 new interests waiting for your reply.",
        "link": "/my/interests", "read": False, "created_at": stamp,
    })


def run():
    ensure_defaults()
    load_default_site_images()
    if settings.SEED_SAMPLE_PROFILES and db.users.count_documents({"role": "user"}) == 0:
        create_sample_profiles(36)
    if settings.SEED_SAMPLE_PROFILES:
        create_sample_content()
    if settings.USE_MOCK_DB:
        create_demo_member()


if __name__ == "__main__":
    from .db import ensure_indexes

    ensure_indexes()
    run()
    print("Seed complete.")
