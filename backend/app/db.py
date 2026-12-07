"""MongoDB connection. Uses an in-memory stand-in when MONGO_URL is not set."""
from .config import settings

if settings.USE_MOCK_DB:
    import mongomock

    client = mongomock.MongoClient()
else:
    from pymongo import MongoClient

    client = MongoClient(settings.MONGO_URL, serverSelectionTimeoutMS=10000)

db = client[settings.DB_NAME]


def ensure_indexes():
    db.users.create_index("email", unique=True)
    db.users.create_index("mobile", unique=True, sparse=True)
    db.users.create_index("profile_id", unique=True, sparse=True)
    db.users.create_index([("role", 1), ("status", 1), ("gender", 1), ("dob", 1)])
    db.users.create_index([("religion", 1), ("caste", 1)])
    db.users.create_index("last_active")
    db.interests.create_index([("from_id", 1), ("to_id", 1)], unique=True)
    db.interests.create_index([("to_id", 1), ("status", 1)])
    db.shortlists.create_index([("user_id", 1), ("profile_id", 1)], unique=True)
    db.profile_views.create_index([("viewer_id", 1), ("profile_id", 1)], unique=True)
    db.profile_views.create_index("profile_id")
    db.contact_unlocks.create_index([("viewer_id", 1), ("profile_id", 1)], unique=True)
    db.blocks.create_index([("user_id", 1), ("blocked_id", 1)], unique=True)
    db.messages.create_index([("conv", 1), ("created_at", 1)])
    db.messages.create_index([("to_id", 1), ("read", 1)])
    db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    db.payments.create_index("user_id")
    db.payments.create_index("created_at")
    db.photos.create_index("user_id")
    db.plans.create_index("code", unique=True)
