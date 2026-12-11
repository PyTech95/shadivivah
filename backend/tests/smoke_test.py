"""End-to-end API check.

Run from the backend folder:
    python tests/smoke_test.py                                   (in-memory database)
    TEST_MONGO_URL="mongodb+srv://..." python tests/smoke_test.py  (real MongoDB, throwaway database)
"""
import os
import sys

TEST_MONGO_URL = os.environ.get("TEST_MONGO_URL", "")
if TEST_MONGO_URL:
    # Real MongoDB: uses a throwaway database that is dropped at the end.
    import uuid

    os.environ["MONGO_URL"] = TEST_MONGO_URL
    os.environ["USE_MOCK_DB"] = "0"
    os.environ["DB_NAME"] = "shadivivah_test_" + uuid.uuid4().hex[:8]
else:
    os.environ["MONGO_URL"] = ""
    os.environ["USE_MOCK_DB"] = "1"
os.environ["SEED_SAMPLE_PROFILES"] = "1"
os.environ["ADMIN_EMAIL"] = "admin@shadivivah.com"
os.environ["ADMIN_PASSWORD"] = "Admin@12345"
os.environ["RAZORPAY_KEY_ID"] = ""
os.environ["RAZORPAY_KEY_SECRET"] = ""
os.environ["PAYMENT_TEST_MODE"] = "1"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89"
    b"\x00\x00\x00\rIDATx\x9cc\xf8\xcf\xc0\xf0\x1f\x00\x05\x00\x01\xff\x89\x99=\x1d\x00\x00\x00\x00IEND\xaeB`\x82"
)

passed = 0


def check(label, condition, extra=""):
    global passed
    if not condition:
        print(f"FAIL  {label}  {extra}")
        raise SystemExit(1)
    passed += 1
    print(f"ok    {label}")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def reg_payload(**over):
    base = {
        "profile_for": "Self", "name": "Test Bride", "gender": "female", "dob": "1999-04-12",
        "email": "bride@test.in", "mobile": "9876543210", "password": "Secret@123", "religion": "Hindu",
        "caste": "Brahmin", "mother_tongue": "Hindi", "marital_status": "Never married", "state": "Bihar",
        "city": "Patna", "height_cm": 160, "education": "MBA / PGDM", "profession": "Banking professional",
        "annual_income": 4, "accept_terms": True,
    }
    base.update(over)
    return base


with TestClient(app) as c:
    # ----- public -----
    meta = c.get("/api/meta").json()
    check("meta has masters and settings", "religions" in meta["masters"] and meta["settings"]["free_profile_views"] == 10)
    check("test payment mode is on", meta["payments"]["test_mode"] is True)
    base_photo_profiles = c.get("/api/search", params={"with_photo": "true"}).json()["total"]
    home = c.get("/api/home").json()
    bundled = len(home["images"]["hero"])
    check("bundled home page pictures are loaded", bundled == 5 and home["images"]["journey"] is not None and len(home["images"]["insta"]) == 3, str(home["images"]))
    check("sample stories and testimonials are labelled", len(home["stories"]) == 2 and all(x["is_sample"] and x["photo"] for x in home["stories"])
          and len(home["testimonials"]) == 3 and all(x["is_sample"] for x in home["testimonials"]))
    check("story photo is served", c.get(f"/api/site-images/{home['stories'][0]['photo']}").status_code == 200)
    check("bundled portraits sit on four sample profiles", base_photo_profiles == 4)
    with_photos = c.get("/api/search", params={"with_photo": "true", "page_size": 50}).json()["items"]
    check("the turban portrait is on a Sikh groom", [p["religion"] for p in with_photos if p["gender"] == "male"].count("Sikh") == 1
          and sum(1 for p in with_photos if p["gender"] == "male") == 2, str([(p["gender"], p["religion"]) for p in with_photos]))
    check("portrait profiles show on the home page", sum(1 for p in home["featured"] if p["photo"]) == 4)
    check("home has featured profiles and 7 plans", len(home["featured"]) == 8 and len(home["plans"]) == 7)
    check("plans come in three durations", sorted({p["duration_days"] for p in home["plans"] if p["price"]}) == [90, 180, 365])
    check("cards carry lifestyle labels and a prompt", all(p["lifestyle"] and p["prompt"] for p in home["featured"]) and len(home["cities"]) > 3)
    fit = c.get("/api/search", params={"lifestyle": ["Non-smoker", "Fitness & outdoors"], "page_size": 50}).json()
    check("lifestyle filter narrows the search", 0 < fit["total"] < 36 and all("Fitness & outdoors" in p["lifestyle"] and "Non-smoker" in p["lifestyle"] for p in fit["items"]), str(fit["total"]))
    check("guests see short names", all(p["name"].endswith(".") for p in home["featured"]))

    # ----- registration rules -----
    r = c.post("/api/auth/register", json=reg_payload(gender="male", dob="2008-01-01", email="x@test.in", mobile="9876500000"))
    check("groom under 21 is refused", r.status_code == 422 and "21" in r.json()["detail"], r.text)
    r = c.post("/api/auth/register", json=reg_payload(mobile="12345"))
    check("bad mobile is refused", r.status_code == 422)
    r = c.post("/api/auth/register", json=reg_payload(accept_terms=False))
    check("terms must be accepted", r.status_code == 422)
    r = c.post("/api/auth/register", json=reg_payload())
    check("bride registers", r.status_code == 200, r.text)
    bride = r.json()
    bt = bride["token"]
    check("new profile waits for approval", bride["user"]["status"] == "pending")
    check("profile id issued", bride["user"]["profile_id"].startswith("SV"))
    r = c.post("/api/auth/register", json=reg_payload())
    check("duplicate email refused", r.status_code == 409)
    r = c.post("/api/auth/register", json=reg_payload(
        name="Test Groom", gender="male", dob="1995-02-20", email="groom@test.in", mobile="9876543211", height_cm=175))
    check("groom registers", r.status_code == 200, r.text)
    gt = r.json()["token"]
    groom_id = r.json()["user"]["id"]
    bride_id = bride["user"]["id"]

    # ----- login -----
    check("login with mobile", c.post("/api/auth/login", json={"identifier": "9876543210", "password": "Secret@123"}).status_code == 200)
    check("wrong password refused", c.post("/api/auth/login", json={"identifier": "bride@test.in", "password": "nope"}).status_code == 401)
    r = c.post("/api/auth/login", json={"identifier": "admin@shadivivah.com", "password": "Admin@12345"})
    check("admin login", r.status_code == 200 and r.json()["user"]["role"] == "admin")
    at = r.json()["token"]
    check("member cannot open admin", c.get("/api/admin/stats", headers=auth(bt)).status_code == 403)
    check("guest cannot open /me", c.get("/api/me").status_code == 401)

    # ----- pending members cannot contact -----
    samples = c.get("/api/search", params={"gender": "male", "page_size": 30}, headers=auth(bt)).json()
    check("search works for members", samples["total"] >= 15)
    check("pending profile is not in search", all(p["id"] != groom_id for p in samples["items"]))
    r = c.post("/api/interests", json={"to": samples["items"][0]["id"]}, headers=auth(bt))
    check("pending member cannot send interest", r.status_code == 403)

    # ----- admin approval -----
    st = c.get("/api/admin/stats", headers=auth(at)).json()
    check("stats count pending approvals", st["pending_approvals"] == 2, str(st["pending_approvals"]))
    pend = c.get("/api/admin/members", params={"status": "pending"}, headers=auth(at)).json()
    check("pending list has both", pend["total"] == 2)
    for uid in (bride_id, groom_id):
        r = c.patch(f"/api/admin/members/{uid}", json={"status": "active", "verified": True}, headers=auth(at))
        check(f"admin approves {uid[:6]}", r.status_code == 200 and r.json()["status"] == "active")
    me = c.get("/api/me", headers=auth(bt)).json()
    check("member sees approval + notification", me["status"] == "active" and me["counts"]["unread_notifications"] >= 2)

    # ----- profile, partner, privacy, photo -----
    r = c.put("/api/me/profile", json={"about": "Hello there, this is my profile.", "diet": "Vegetarian", "father_occupation": "Teacher", "height_cm": 162}, headers=auth(bt))
    check("profile update", r.status_code == 200 and r.json()["diet"] == "Vegetarian" and r.json()["height_cm"] == 162)
    check("bad option refused", c.put("/api/me/profile", json={"diet": "Air"}, headers=auth(bt)).status_code == 422)
    r = c.put("/api/me/partner", json={"age_min": 30, "age_max": 26, "religion": ["Hindu"], "marital_status": ["Never married"], "state": ["Bihar", "Nowhere"]}, headers=auth(bt))
    p = r.json()["partner"]
    check("partner prefs cleaned", p["age_min"] == 26 and p["age_max"] == 30 and p["state"] == ["Bihar"])
    r = c.post("/api/me/photos", files={"file": ("a.png", PNG, "image/png")}, headers=auth(bt))
    check("photo upload", r.status_code == 200 and r.json()["photo"], r.text)
    photo_id = r.json()["photo"]
    check("photo served", c.get(f"/api/photos/{photo_id}").status_code == 200)
    check("non-image refused", c.post("/api/me/photos", files={"file": ("a.txt", b"hello", "text/plain")}, headers=auth(bt)).status_code == 415)
    c.put("/api/me/privacy", json={"photo": "accepted"}, headers=auth(bt))
    s = c.get("/api/search", params={"profile_id": bride["user"]["profile_id"]}, headers=auth(gt)).json()
    check("photo hidden until interest accepted", s["total"] == 1 and s["items"][0]["photo"] is None and s["items"][0]["photo_locked"])

    # ----- search filters -----
    s = c.get("/api/search", params={"gender": "female", "age_min": 24, "age_max": 27}).json()
    check("age filter", s["total"] > 0 and all(24 <= p["age"] <= 27 for p in s["items"]))
    s = c.get("/api/search", params={"religion": ["Sikh", "Jain"], "page_size": 30}).json()
    check("multi religion filter", all(p["religion"] in ("Sikh", "Jain") for p in s["items"]))
    s = c.get("/api/search", params={"caste": ["Brahmin"], "state": ["Bihar", "Uttar Pradesh"], "page_size": 30}).json()
    check("community + state filter", all(p["caste"] == "Brahmin" and p["state"] in ("Bihar", "Uttar Pradesh") for p in s["items"]))
    s = c.get("/api/search", params={"income_min": 6, "height_min": 170, "page_size": 30}).json()
    check("income + height filter", all(p["annual_income"] >= 6 and p["height_cm"] >= 170 for p in s["items"]))
    s = c.get("/api/search", params={"with_photo": "true"}).json()
    check("with-photo filter", s["total"] == base_photo_profiles + 1)
    s = c.get("/api/search", params={"city": "pat", "page_size": 30}).json()
    check("city prefix filter", s["total"] > 0 and all(p["city"].lower().startswith("pat") for p in s["items"]))
    s1 = c.get("/api/search", params={"gender": "male", "sort": "age_asc", "page_size": 30}).json()
    ages = [p["age"] for p in s1["items"]]
    check("sort by age", ages == sorted(ages))
    s2 = c.get("/api/search", params={"gender": "male", "page": 2, "page_size": 5}).json()
    check("pagination", s2["page"] == 2 and len(s2["items"]) == 5)

    # ----- matches -----
    m = c.get("/api/matches", headers=auth(bt)).json()
    check("matches are opposite gender with a score", m["total"] > 0 and all(p["gender"] == "male" for p in m["items"]) and "match_percent" in m["items"][0])
    best = c.get("/api/search", params={"gender": "male", "sort": "match", "page_size": 12}, headers=auth(bt)).json()["items"]
    scores = [p.get("match_percent", -1) for p in best]
    check("search can sort by match for members", scores == sorted(scores, reverse=True) and scores[0] > 0, str(scores))
    r = c.put("/api/me/profile", json={"interests": ["Travel", "Music", "Not a real one"], "ideal_sunday": "Chai and a long walk.", "looking_for": "Someone kind."}, headers=auth(bt))
    check("member saves interests and prompts", r.status_code == 200 and r.json()["interests"] == ["Travel", "Music"] and r.json()["ideal_sunday"].startswith("Chai"), r.text[:200])

    # ----- free view limit -----
    grooms = [p["id"] for p in c.get("/api/search", params={"gender": "male", "page_size": 30}, headers=auth(bt)).json()["items"] if p["id"] != groom_id]
    for i, pid in enumerate(grooms[:10]):
        r = c.get(f"/api/profiles/{pid}", headers=auth(bt))
        check(f"free view {i + 1}/10", r.status_code == 200 and r.json()["views"]["used"] == i + 1, r.text)
    check("viewed profile can be reopened", c.get(f"/api/profiles/{grooms[0]}", headers=auth(bt)).status_code == 200)
    r = c.get(f"/api/profiles/{grooms[10]}", headers=auth(bt))
    check("11th profile hits the paywall", r.status_code == 402 and r.json()["detail"]["code"] == "view_limit", r.text)
    r = c.post(f"/api/profiles/{grooms[0]}/contact", headers=auth(bt))
    check("free member cannot see contact", r.status_code == 402 and r.json()["detail"]["code"] == "premium_required")

    # ----- admin changes the free limit -----
    r = c.put("/api/admin/settings", json={"free_profile_views": 12}, headers=auth(at))
    check("admin raises free limit", r.json()["free_profile_views"] == 12)
    check("limit change applies at once", c.get(f"/api/profiles/{grooms[10]}", headers=auth(bt)).status_code == 200)
    c.put("/api/admin/settings", json={"free_profile_views": 10}, headers=auth(at))
    check("paywall is back", c.get(f"/api/profiles/{grooms[11]}", headers=auth(bt)).status_code == 402)
    c.put("/api/admin/settings", json={"launch_free_mode": True}, headers=auth(at))
    check("launch-free mode removes the limit", c.get(f"/api/profiles/{grooms[11]}", headers=auth(bt)).status_code == 200)
    c.put("/api/admin/settings", json={"launch_free_mode": False}, headers=auth(at))

    # ----- interests -----
    r = c.post("/api/interests", json={"to": bride_id, "message": "Namaste"}, headers=auth(gt))
    check("groom sends interest", r.status_code == 200, r.text)
    interest_id = r.json()["id"]
    check("duplicate interest refused", c.post("/api/interests", json={"to": bride_id}, headers=auth(gt)).status_code == 409)
    box = c.get("/api/interests", params={"box": "received"}, headers=auth(bt)).json()
    check("bride sees the interest", any(i["id"] == interest_id for i in box["items"]))
    r = c.post(f"/api/messages/{bride_id}", json={"text": "hi"}, headers=auth(gt))
    check("no chat before acceptance", r.status_code == 403)
    r = c.post(f"/api/interests/{interest_id}/respond", json={"action": "accept"}, headers=auth(bt))
    check("bride accepts", r.json()["status"] == "accepted")
    s = c.get("/api/search", params={"profile_id": bride["user"]["profile_id"]}, headers=auth(gt)).json()
    check("photo visible after acceptance", s["items"][0]["photo"] == photo_id)
    for pid in grooms[1:6]:
        c.post("/api/interests", json={"to": pid}, headers=auth(bt))
    r = c.post("/api/interests", json={"to": grooms[6]}, headers=auth(bt))
    check("free daily interest limit", r.status_code == 402 and r.json()["detail"]["code"] == "interest_limit", r.text)

    # ----- chat needs a paid plan -----
    r = c.post(f"/api/messages/{bride_id}", json={"text": "hi"}, headers=auth(gt))
    check("free member cannot chat", r.status_code == 402)

    # ----- membership -----
    r = c.post("/api/membership/checkout", json={"plan_code": "pro-6"}, headers=auth(gt))
    check("checkout opens in test mode", r.status_code == 200 and r.json()["mode"] == "test", r.text)
    r = c.post("/api/membership/test-pay", json={"payment_id": r.json()["payment_id"]}, headers=auth(gt))
    check("test payment activates Pro", r.status_code == 200 and r.json()["user"]["membership"]["plan_code"] == "pro-6")
    check("free plan cannot be bought", c.post("/api/membership/checkout", json={"plan_code": "free"}, headers=auth(gt)).status_code == 404)
    r = c.post(f"/api/messages/{bride_id}", json={"text": "Namaste ji"}, headers=auth(gt))
    check("paid member can chat", r.status_code == 200)
    t = c.get(f"/api/messages/{groom_id}", headers=auth(bt)).json()
    check("bride reads the message but cannot reply on free plan", len(t["items"]) == 1 and t["can_send"] is False)
    conv = c.get("/api/conversations", headers=auth(bt)).json()
    check("conversation list", len(conv["items"]) == 1 and conv["items"][0]["last"]["text"] == "Namaste ji")
    r = c.post(f"/api/profiles/{bride_id}/contact", headers=auth(gt))
    check("paid member unlocks contact", r.status_code == 200 and r.json()["contact"]["mobile"] == "9876543210" and r.json()["contact_views_left"] == 44)
    r = c.post(f"/api/profiles/{bride_id}/contact", headers=auth(gt))
    check("second look does not use quota", "contact_views_left" not in r.json())
    brides = [p["id"] for p in c.get("/api/search", params={"gender": "female", "page_size": 30}, headers=auth(gt)).json()["items"]]
    codes = [c.get(f"/api/profiles/{pid}", headers=auth(gt)).status_code for pid in brides[:14]]
    check("paid member views without limit", all(code == 200 for code in codes))
    hist = c.get("/api/membership/history", headers=auth(gt)).json()
    check("payment history", len(hist["items"]) == 1 and hist["items"][0]["amount"] == 3799)

    # ----- shortlist, visitors, block, report -----
    c.post(f"/api/shortlist/{grooms[0]}", headers=auth(bt))
    check("shortlist", len(c.get("/api/me/shortlist", headers=auth(bt)).json()["items"]) == 1)
    c.delete(f"/api/shortlist/{grooms[0]}", headers=auth(bt))
    check("shortlist removed", len(c.get("/api/me/shortlist", headers=auth(bt)).json()["items"]) == 0)
    c.get(f"/api/profiles/{bride_id}", headers=auth(gt))
    v = c.get("/api/me/visitors", headers=auth(bt)).json()
    check("who viewed my profile", any(i["profile"]["id"] == groom_id for i in v["items"]))
    r = c.post(f"/api/profiles/{grooms[2]}/report", json={"reason": "Fake profile", "details": "Looks copied"}, headers=auth(bt))
    check("report profile", r.status_code == 200)
    c.post(f"/api/profiles/{grooms[3]}/block", headers=auth(bt))
    s = c.get("/api/search", params={"gender": "male", "page_size": 30}, headers=auth(bt)).json()
    check("blocked profile leaves search", all(p["id"] != grooms[3] for p in s["items"]))
    c.delete(f"/api/profiles/{grooms[3]}/block", headers=auth(bt))

    # ----- saved search, notifications, password -----
    r = c.post("/api/me/saved-searches", json={"name": "Patna grooms", "query": "gender=male&city=Patna"}, headers=auth(bt))
    check("save search", r.status_code == 200)
    check("saved search list", len(c.get("/api/me/saved-searches", headers=auth(bt)).json()["items"]) == 1)
    c.post("/api/me/notifications/read", headers=auth(bt))
    check("notifications marked read", c.get("/api/me", headers=auth(bt)).json()["counts"]["unread_notifications"] == 0)
    r = c.post("/api/auth/change-password", json={"current_password": "Secret@123", "new_password": "NewSecret@1"}, headers=auth(bt))
    check("change password", r.status_code == 200 and c.post("/api/auth/login", json={"identifier": "bride@test.in", "password": "NewSecret@1"}).status_code == 200)

    # ----- stories and enquiries -----
    r = c.post("/api/stories", json={"bride_name": "Test Bride", "groom_name": "Test Groom", "city": "Patna", "story": "We met on the site and our families liked each other at once."}, headers=auth(bt))
    check("story submitted", r.status_code == 200)
    check("story not public before approval", len(c.get("/api/stories").json()["items"]) == 2)
    sid = [x for x in c.get("/api/admin/stories", headers=auth(at)).json()["items"] if x["status"] == "pending"][0]["id"]
    c.patch(f"/api/admin/stories/{sid}", json={"status": "published"}, headers=auth(at))
    check("story public after approval", len(c.get("/api/stories").json()["items"]) == 3)
    r = c.post("/api/admin/stories", data={"bride_name": "Asha", "groom_name": "Vivek", "city": "Gaya", "story": "Added by the office after the family shared their wedding news with us."},
               files={"file": ("s.png", PNG, "image/png")}, headers=auth(at))
    check("admin adds a story with a photo", r.status_code == 200 and r.json()["photo"] and r.json()["status"] == "published", r.text)
    r = c.post("/api/admin/stories", data={"bride_name": "Rekha", "groom_name": "Sumit", "story": "A second story added by the office, this one without any photo."}, headers=auth(at))
    check("admin adds a story without a photo", r.status_code == 200 and r.json()["photo"] is None, r.text)
    check("too-short story refused", c.post("/api/admin/stories", data={"bride_name": "A", "groom_name": "B", "story": "Short"}, headers=auth(at)).status_code == 422)
    check("member cannot add admin stories", c.post("/api/admin/stories", data={"bride_name": "A", "groom_name": "B", "story": "x" * 40}, headers=auth(bt)).status_code == 403)
    r = c.post("/api/admin/testimonials", json={"name": "Sunita Devi", "place": "Patna", "text": "The team helped us complete the profile on the phone."}, headers=auth(at))
    check("admin adds a testimonial", r.status_code == 200 and not r.json()["is_sample"], r.text)
    check("testimonial shows on the home page", any(t["name"] == "Sunita Devi" for t in c.get("/api/home").json()["testimonials"]))
    check("short testimonial refused", c.post("/api/admin/testimonials", json={"name": "A", "text": "Nice"}, headers=auth(at)).status_code == 422)
    r = c.put("/api/admin/settings", json={"instagram_url": "https://www.instagram.com/example"}, headers=auth(at))
    check("instagram link saved", r.status_code == 200 and c.get("/api/meta").json()["settings"]["instagram_url"].endswith("/example"), r.text)
    check("bad instagram link refused", c.put("/api/admin/settings", json={"instagram_url": "javascript:alert(1)"}, headers=auth(at)).status_code == 422)
    check("enquiry accepted", c.post("/api/enquiries", json={"name": "Ravi", "mobile": "9999999999", "message": "Please call me about plans."}).status_code == 200)
    check("admin sees enquiry", len(c.get("/api/admin/enquiries", headers=auth(at)).json()["items"]) == 1)

    # ----- admin: plans, payments, reports, manual plan, reset, export -----
    r = c.put("/api/admin/plans/pro-3", json={"price": 999, "contact_views": 25}, headers=auth(at))
    check("admin edits plan price", r.json()["price"] == 999 and r.json()["contact_views"] == 25)
    check("public plans show new price", [p for p in c.get("/api/plans").json()["items"] if p["code"] == "pro-3"][0]["price"] == 999)
    r = c.post("/api/admin/plans", json={"name": "Diamond", "price": 7999, "duration_days": 365, "contact_views": 500, "can_message": True, "features": "Everything\nRelationship manager"}, headers=auth(at))
    check("admin adds plan", r.status_code == 200 and r.json()["code"] == "diamond" and len(r.json()["features"]) == 2)
    check("admin deletes plan", c.delete("/api/admin/plans/diamond", headers=auth(at)).status_code == 200)
    check("free plan protected", c.delete("/api/admin/plans/free", headers=auth(at)).status_code == 400)
    pay = c.get("/api/admin/payments", headers=auth(at)).json()
    check("payments list", pay["total"] == 1 and pay["items"][0]["member_name"] == "Test Groom")
    r = c.post(f"/api/admin/members/{bride_id}/membership", json={"plan_code": "pro-3", "amount": 900, "note": "Cash at office"}, headers=auth(at))
    check("admin activates plan by hand", r.json()["membership"]["plan_code"] == "pro-3")
    check("bride can now reply in chat", c.post(f"/api/messages/{groom_id}", json={"text": "Namaste"}, headers=auth(bt)).status_code == 200)
    st = c.get("/api/admin/stats", headers=auth(at)).json()
    check("stats: revenue and paid members", st["revenue_total"] == 3799 + 900 and st["paid_members"] >= 2 and len(st["registrations"]) == 14)
    rep = c.get("/api/admin/reports", headers=auth(at)).json()
    check("reports list", len(rep["items"]) == 1 and rep["items"][0]["reason"] == "Fake profile")
    c.patch(f"/api/admin/reports/{rep['items'][0]['id']}", json={"status": "resolved", "block_member": True, "admin_note": "Blocked"}, headers=auth(at))
    check("blocked member leaves search", all(p["id"] != grooms[2] for p in c.get("/api/search", params={"gender": "male", "page_size": 30}).json()["items"]))
    r = c.post(f"/api/admin/members/{groom_id}/reset-password", headers=auth(at))
    temp = r.json()["temporary_password"]
    check("admin resets password", c.post("/api/auth/login", json={"identifier": "groom@test.in", "password": temp}).status_code == 200)
    r = c.get("/api/admin/members/export", headers=auth(at))
    check("CSV export", r.status_code == 200 and "Profile ID" in r.text and "Test Groom" in r.text)
    d = c.get(f"/api/admin/members/{bride_id}", headers=auth(at)).json()
    check("member detail", d["member"]["email"] == "bride@test.in" and len(d["payments"]) == 1)
    r = c.patch(f"/api/admin/members/{groom_id}", json={"status": "rejected", "reject_reason": "Photo unclear"}, headers=auth(at))
    check("admin rejects with reason", r.json()["status"] == "rejected")
    r = c.put("/api/me/profile", json={"about": "Updated after rejection, please review again."}, headers=auth(gt))
    check("edited profile returns to approval queue", r.json()["status"] == "pending")

    # ----- real photos: home page slideshow and admin upload for a member -----
    r = c.post("/api/admin/site-images", data={"slot": "hero"}, files={"file": ("h.png", PNG, "image/png")}, headers=auth(at))
    check("admin uploads a hero photo", r.status_code == 200 and len(r.json()["hero"]) == bundled + 1, r.text)
    hero_id = r.json()["hero"][-1]
    r = c.post("/api/admin/site-images", data={"slot": "hero"}, files={"file": ("h.png", PNG, "image/png")}, headers=auth(at))
    check("slideshow is capped at 6 photos", r.status_code == 400)
    old_journey = home["images"]["journey"]
    r = c.post("/api/admin/site-images", data={"slot": "journey"}, files={"file": ("j.png", PNG, "image/png")}, headers=auth(at))
    check("admin replaces the how-it-works photo", r.json()["journey"] not in (None, old_journey))
    check("home page lists the photos", c.get("/api/home").json()["images"]["hero"][-1] == hero_id)
    check("site photo is served publicly", c.get(f"/api/site-images/{hero_id}").status_code == 200)
    check("member cannot upload site photos", c.post("/api/admin/site-images", data={"slot": "hero"}, files={"file": ("h.png", PNG, "image/png")}, headers=auth(bt)).status_code == 403)
    check("non-image refused for site photos", c.post("/api/admin/site-images", data={"slot": "hero"}, files={"file": ("h.txt", b"hello", "text/plain")}, headers=auth(at)).status_code == 415)
    check("admin removes a hero photo", len(c.delete(f"/api/admin/site-images/{hero_id}", headers=auth(at)).json()["hero"]) == bundled)
    r = c.post("/api/admin/site-images", data={"slot": "insta"}, files={"file": ("i.png", PNG, "image/png")}, headers=auth(at))
    check("admin adds an Instagram photo", r.status_code == 200 and len(r.json()["insta"]) == 4, r.text)
    r = c.post(f"/api/admin/members/{groom_id}/photos", files={"file": ("g.png", PNG, "image/png")}, headers=auth(at))
    check("admin adds a profile photo for a member", r.status_code == 200 and c.get("/api/me", headers=auth(gt)).json()["photo"] is not None, r.text)

    # ----- sample data and account deletion -----
    n = c.get("/api/admin/stats", headers=auth(at)).json()["sample_profiles"]
    r = c.delete("/api/admin/sample-profiles", headers=auth(at))
    check("sample profiles deleted", r.json()["deleted"] == n and c.get("/api/admin/stats", headers=auth(at)).json()["sample_profiles"] == 0)
    after = c.get("/api/home").json()
    check("sample stories and testimonials deleted, real ones kept", r.json()["stories"] == 2 and r.json()["testimonials"] == 3
          and len(after["stories"]) == 3 and all(not x["is_sample"] for x in after["stories"]) and [t["name"] for t in after["testimonials"]] == ["Sunita Devi"], str(r.json()))
    r = c.post("/api/admin/sample-profiles", json={"count": 10}, headers=auth(at))
    check("sample profiles re-created", r.json()["created"] == 10)
    check("wrong password blocks deletion", c.post("/api/me/delete", json={"password": "x"}, headers=auth(bt)).status_code == 400)
    check("account deleted", c.post("/api/me/delete", json={"password": "NewSecret@1"}, headers=auth(bt)).status_code == 200)
    check("deleted account cannot log in", c.post("/api/auth/login", json={"identifier": "bride@test.in", "password": "NewSecret@1"}).status_code == 401)

if TEST_MONGO_URL:
    from app.db import client

    client.drop_database(os.environ["DB_NAME"])
print(f"\nAll {passed} checks passed.")
