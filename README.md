# ShadiVivah.com

A complete matrimonial website: public site, member panel and admin panel.

- **Frontend:** React 18 + Vite + React Router (`frontend/`)
- **Backend:** Python FastAPI (`backend/`)
- **Database:** MongoDB (Atlas or self-hosted)
- **Payments:** Razorpay (UPI, cards, net banking)

## What is included

**Public site**
- Home page: headline with a quick match finder (bride/groom, city, age, lifestyle non-negotiables and a live count of verified profiles), a photo slideshow card, "Discover matches by how you actually live" with lifestyle chips and a featured match you can step through, three trust cards, success stories, testimonials, a free vs paid membership table with a short registration form, and an Instagram photo row
- Home page photos: upload them from Admin > Settings > Home page photos (top slideshow and Instagram row)
- Discover (search): lifestyle and interest chips (Non-smoker, Vegetarian, Travel, Pet friendly and so on), bride/groom, city, age, verified only, with photo, plus the family, community and career filters: religion, community (caste), mother tongue, marital status, state, height, education, profession, income, diet, manglik, profile ID. Sorting (members also get "Highest match"), pagination, saved searches
- Profile page: photo, lifestyle labels, "My ideal Sunday" and "What I'm looking for in a partner" prompts, details in tabs (Education & Career, Family & Roots, Partner Preferences, Basics), a compatibility breakdown for logged-in members, and "Share with family"
- Registration in 4 steps (legal age check: bride 18, groom 21), login with email or mobile
- Membership page with a 3 / 6 / 12 month switch (Free, ShadiVivah Pro, Pro+ Assisted), success stories, contact form, help/FAQ, safety tips, privacy policy, terms

**Member panel** (`/my`)
- Dashboard, matches scored against partner preferences, interests (send / accept / decline / withdraw), shortlist, who viewed my profile
- Interests & conversations: chats, interests waiting for a reply and the shortlist in one screen, with "You both matched on…" and ready-made icebreakers
- Profile editing (basic, religion, education and work, family, about and lifestyle with interests and prompts, partner preferences, contact), photos (up to 6, resized in the browser), privacy for photos and contact details, hide profile, delete profile, block and report
- Free plan limit: a free member can open N full profiles (default 10), then sees the upgrade screen. Contact details and chat need a paid plan
- Notifications

**Admin panel** (`/admin`)
- Dashboard: members, registrations chart, approvals waiting, paid members, revenue, reports, enquiries
- Members: search, filter, approve / reject with reason / block, verified badge, show first in search, activate a plan by hand (cash or bank transfer), reset password, add or remove photos for a member, delete, CSV export
- Approval queue for new profiles
- Plans: add / edit / switch off; name, one-line description, price, duration, contact views, chat, recommended. Plans with the same name and different durations show under one card with the 3 / 6 / 12 month switch
- Payments, reports, enquiries
- Success stories: add a story with the couple's photo, or publish / unpublish stories sent by members
- Testimonials: add / delete the quotes that rotate on the home page
- Settings: free profile views, free interests per day, **launch offer switch** (everything free for all members), approval on/off, site name and support details, Instagram page link, home page photos (top slideshow, Instagram row), sample content

## Try it in two minutes (no MongoDB needed)

The zip already contains a built frontend (`frontend/dist`), and the backend falls back to a temporary in-memory database when `MONGO_URL` is not set.

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Open http://localhost:8000

| Login | Email | Password |
|---|---|---|
| Member | demo@shadivivah.com | Demo@12345 |
| Admin | admin@shadivivah.com | Admin@12345 |

These two logins, the 36 sample profiles and test payments exist **only** in this in-memory mode. Data resets when the server restarts.

## Development setup

```bash
# terminal 1: backend
cd backend
cp .env.example .env          # fill in MONGO_URL, JWT_SECRET, ADMIN_PASSWORD
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# terminal 2: frontend (http://localhost:5173, forwards /api to :8000)
cd frontend
npm install
npm run dev
```

## Configuration (`backend/.env`)

| Variable | Purpose |
|---|---|
| `MONGO_URL` | MongoDB connection string. Empty = in-memory trial mode |
| `DB_NAME` | Database name (default `shadivivah`) |
| `JWT_SECRET` | Long random string for login tokens. Required in production |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account, created on first start. If the password is empty, one is generated and printed once in the server log |
| `CORS_ORIGINS` | Frontend origins allowed to call the API, comma separated. Only needed when the frontend is hosted separately |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay keys. Until they are set, plans can be activated by hand from the admin panel |
| `PAYMENT_TEST_MODE` | `1` lets a plan be activated without payment, for testing. Keep `0` in production |
| `SEED_SAMPLE_PROFILES` | `1` adds 36 sample profiles on first start of an empty database |
| `REVIEW_MODE` | `1` for a hosted review site in trial mode: trial passwords are derived from `JWT_SECRET`, printed once in the server log, and the Trial logins helper is hidden |
| `DEMO_PASSWORD`, `SHOW_TRIAL_LOGINS` | Trial mode only. Password of the ready-made member login, and whether the login page shows the Trial logins helper. Set `SHOW_TRIAL_LOGINS=0` on a hosted review site |

Frontend: `frontend/.env` with `VITE_API_URL=https://your-api-host` is only needed when the frontend is hosted separately from the backend.

## Deployment

**Option A: two services (static frontend + API)**
1. Backend as a web service. Build: `pip install -r requirements.txt`. Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Root directory: `backend`. Add the `.env` values as environment variables, with `CORS_ORIGINS` set to the frontend URL.
2. Frontend as a static site. Root directory: `frontend`. Build: `npm install && npm run build`. Publish directory: `dist`. Environment: `VITE_API_URL` = backend URL. Add a rewrite rule `/*` to `/index.html` (the `_redirects` file already does this on Netlify).

**Option B: one Python service (how the review site on Render is set up)**
- Runtime: Python. Build command: `pip install -r backend/requirements.txt`. Start command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- The built frontend (`frontend/dist`) is committed to the repo, so the service needs no Node. After changing the frontend run `npm run build` in `frontend/` and commit `dist`.
- Without `MONGO_URL` the service runs in trial mode: data resets whenever the service restarts or goes to sleep. Add `MONGO_URL` (MongoDB Atlas) to keep data.

**Option C: one container**
```bash
docker build -t shadivivah .
docker run -p 8000:8000 --env-file backend/.env shadivivah
```
The backend serves the built frontend itself, so there is one URL and no CORS setup.

MongoDB: create a free cluster on MongoDB Atlas, add a database user, allow the server's IP, and paste the connection string into `MONGO_URL`.

## Razorpay

1. Create the Razorpay account in the client's name and complete KYC.
2. Put the **test** keys in `.env` first and buy a plan with Razorpay's test cards.
3. Switch to **live** keys for launch.

The flow: the backend creates an order, the browser opens Razorpay Checkout, and the backend verifies the signature before activating the plan.

## Before going live

- [ ] Set `MONGO_URL`, `JWT_SECRET`, `ADMIN_PASSWORD`; keep `PAYMENT_TEST_MODE=0`
- [ ] Log in as admin and change the password
- [ ] Admin > Plans: set the real names, prices and features (current ones are placeholders). "Pro+ Assisted" promises a relationship manager and help with introductions: keep it only if the team will provide that service
- [ ] Admin > Settings: support phone and email, free profile views, launch offer on or off
- [ ] Admin > Settings: upload the home page photos (the client's own, or licensed stock photos)
- [ ] Admin > Settings: delete sample content (sample profiles, the two sample success stories and the three sample testimonials), then add real stories and testimonials
- [ ] Admin > Settings: Instagram page link, and the photos for the Instagram row
- [ ] Privacy policy and Terms are starting drafts. Get them reviewed by a legal adviser
- [ ] Add Razorpay live keys
- [ ] Run the API test against the real database (below)

## Tests

```bash
cd backend
python tests/smoke_test.py                                      # 137 checks on the in-memory database
TEST_MONGO_URL="mongodb+srv://..." python tests/smoke_test.py    # same checks on real MongoDB, in a throwaway database
```

## Photos

- **Home page:** the pictures in `backend/app/default_images` (`hero-1.jpg` to `hero-5.jpg`, `journey.jpg`) are loaded into the database on the first start. They are AI-generated pictures supplied by Pytech. Replace the files before the first start, or remove and upload others from Admin > Settings > Home page photos (up to 6 banner photos, wide, 1600 px or more, and one portrait photo). With no photos the home page shows illustrations.
- **Profiles:** members upload their own photos. The admin can also add a photo for a member (Members > Manage), for families who hand photos over at the office.
- **Sample profiles** never carry a real person's photo: a real face should not sit on an invented profile. `sample-bride-*.jpg` / `sample-groom-*.jpg` in `default_images` are AI-generated portraits, placed on one sample profile each; they go away when the sample profiles are deleted. A religion in the file name (`sample-groom-sikh-1.jpg`) keeps that portrait for a sample profile of that religion.
- **Success stories and testimonials:** two stories (`story-1.jpg`, `story-2.jpg`) and three testimonials are seeded as placeholders and shown with a Sample label. They are invented. Replace them with real ones, given with permission, before launch.
- **Instagram row:** `insta-*.jpg` are loaded as the first photos. The row shows photos uploaded in Admin > Settings (up to 9) and links to the Instagram page set there. It is not an automatic feed: pulling posts live from Instagram needs the client's Instagram business account connected through Meta's API.

## Mobile app (Android)

The app is the same React screens packaged with Capacitor, with an app bar and bottom tabs in place of the website header and footer (`src/platform.js`, class `app` on `<html>`). It talks to the server named in `frontend/.env.app`.

```bash
cd frontend
npm run build:app          # app screens into dist-app
npx cap sync android       # copy them into frontend/android
cd android && ./gradlew assembleDebug    # needs JDK 21 and the Android SDK
```

- Every push that touches `frontend/` builds a review APK on GitHub Actions (`.github/workflows/android-apk.yml`) and publishes it on the repository's Releases page as `ShadiVivah-review.apk`.
- Review APKs are signed with `frontend/android/app/review.keystore`, which is in the repository on purpose so each build installs over the last. The Play Store build needs the owner's own upload key, a release build (`bundleRelease`) and the final application id: `com.shadivivah.app` cannot be changed after the first upload.
- The server must allow the app's origin (`https://localhost`, and `capacitor://localhost` for iOS) in `CORS_ORIGINS`; both are in the default.
- iOS: `npm i @capacitor/ios && npx cap add ios` on a Mac with Xcode and an Apple developer account.

## Not included yet

These need accounts with outside providers, so they are left as the next step:
- Mobile OTP verification (needs an SMS provider such as MSG91)
- Emails: welcome mail, interest alerts, forgot-password link (needs SMTP or an email service). For now the admin resets passwords from the Members page
- Automatic Instagram feed (needs the client's Instagram business account and a Meta API token). Until then the Instagram row is filled from the admin panel
- Hindi version of the interface (the brand and headline are in Hindi, the rest is English)
- Android / iOS apps (the site is responsive and works on phones)

## Project layout

```
backend/
  app/
    main.py          app, CORS, routers, serves frontend/dist
    config.py        environment settings
    db.py            MongoDB connection and indexes
    masters.py       drop-down lists (religions, communities, cities, education ...). Edit here
    seed.py          default settings, plans, admin, sample profiles
    security.py      passwords, tokens, route guards
    services.py      membership activation, account deletion
    utils.py         serializers, age, match score
    validate.py      form validation
    routers/         auth, me, profiles, interests (and chat), membership, public, admin
  tests/smoke_test.py
frontend/
  src/
    api.js, app.jsx, components.jsx, format.js
    styles.css       base, forms, tables, dashboard and admin shell
    theme.css        the visual design: colours, type, home, Discover, profile, pricing, inbox
    pages/           Home, Search, ProfileView, Auth, Plans, Dashboard, Admin, Static
Dockerfile
```

Photos are stored in MongoDB (resized to about 200 KB each in the browser), so they survive redeploys without extra storage. For a very large member base, move them to S3 or Cloudinary.
