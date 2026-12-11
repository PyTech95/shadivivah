"""Membership plans and payments (Razorpay, with a test mode for development)."""
import hashlib
import hmac

import requests
from fastapi import APIRouter, Body, Depends, HTTPException

from ..config import settings
from ..db import db
from ..security import current_user
from ..services import activate_membership, me_payload
from ..utils import get_settings, new_id, now_iso

router = APIRouter(prefix="/api", tags=["membership"])


def plan_out(p):
    return {
        "code": p["code"], "name": p["name"], "tagline": p.get("tagline") or "", "price": int(p.get("price") or 0),
        "duration_days": int(p.get("duration_days") or 0), "contact_views": int(p.get("contact_views") or 0),
        "can_message": bool(p.get("can_message")), "featured_listing": bool(p.get("featured_listing")),
        "recommended": bool(p.get("recommended")), "active": bool(p.get("active", True)),
        "features": list(p.get("features") or []), "sort": int(p.get("sort") or 0),
    }


def razorpay_ready():
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)


@router.get("/plans")
def plans():
    rows = db.plans.find({"active": {"$ne": False}}).sort("sort", 1)
    return {"items": [plan_out(p) for p in rows]}


@router.post("/membership/checkout")
def checkout(payload: dict = Body(...), user=Depends(current_user)):
    plan = db.plans.find_one({"code": payload.get("plan_code"), "active": {"$ne": False}})
    if not plan or plan["code"] == "free" or int(plan.get("price") or 0) <= 0:
        raise HTTPException(404, "This plan is not available.")
    if user.get("role") == "admin":
        raise HTTPException(400, "Admin accounts do not need a membership.")
    payment = {
        "_id": new_id(), "user_id": user["_id"], "plan_code": plan["code"], "plan_name": plan["name"],
        "amount": int(plan["price"]), "currency": "INR", "status": "created", "gateway": None,
        "order_id": None, "gateway_payment_id": None, "created_at": now_iso(), "paid_at": None,
    }
    site = get_settings()["site_name"]
    if razorpay_ready():
        try:
            r = requests.post(
                "https://api.razorpay.com/v1/orders",
                auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
                json={
                    "amount": payment["amount"] * 100, "currency": "INR", "receipt": payment["_id"][:40],
                    "notes": {"plan": plan["code"], "profile_id": user.get("profile_id") or ""},
                },
                timeout=20,
            )
            r.raise_for_status()
            order = r.json()
        except Exception:
            raise HTTPException(502, "Could not reach the payment gateway. Try again in a minute.")
        payment.update({"gateway": "razorpay", "order_id": order["id"]})
        db.payments.insert_one(payment)
        return {
            "mode": "razorpay", "payment_id": payment["_id"], "key_id": settings.RAZORPAY_KEY_ID,
            "order_id": order["id"], "amount": payment["amount"] * 100, "currency": "INR",
            "name": site, "description": f"{plan['name']} membership",
            "prefill": {"name": user.get("name"), "email": user.get("email"), "contact": user.get("mobile")},
        }
    if settings.PAYMENT_TEST_MODE:
        payment["gateway"] = "test"
        db.payments.insert_one(payment)
        return {"mode": "test", "payment_id": payment["_id"], "amount": payment["amount"], "plan_name": plan["name"]}
    raise HTTPException(503, "Online payment is not set up yet. Contact support to activate this plan.")


def _complete(payment, gateway_payment_id):
    plan = db.plans.find_one({"code": payment["plan_code"]})
    if not plan:
        raise HTTPException(404, "Plan not found.")
    db.payments.update_one(
        {"_id": payment["_id"]},
        {"$set": {"status": "paid", "paid_at": now_iso(), "gateway_payment_id": gateway_payment_id}},
    )
    activate_membership(payment["user_id"], plan, source=payment.get("gateway") or "online")


@router.post("/membership/verify")
def verify(payload: dict = Body(...), user=Depends(current_user)):
    payment = db.payments.find_one({"_id": payload.get("payment_id"), "user_id": user["_id"], "gateway": "razorpay"})
    if not payment:
        raise HTTPException(404, "Payment not found.")
    if payment["status"] != "paid":
        order_id = str(payload.get("razorpay_order_id") or "")
        pay_id = str(payload.get("razorpay_payment_id") or "")
        signature = str(payload.get("razorpay_signature") or "")
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode(), f"{order_id}|{pay_id}".encode(), hashlib.sha256
        ).hexdigest()
        if order_id != payment["order_id"] or not hmac.compare_digest(expected, signature):
            db.payments.update_one({"_id": payment["_id"]}, {"$set": {"status": "failed"}})
            raise HTTPException(400, "Payment could not be verified. If money was deducted, contact support with your profile ID.")
        _complete(payment, pay_id)
    return {"ok": True, "user": me_payload(db.users.find_one({"_id": user["_id"]}))}


@router.post("/membership/test-pay")
def test_pay(payload: dict = Body(...), user=Depends(current_user)):
    if not settings.PAYMENT_TEST_MODE or razorpay_ready():
        raise HTTPException(403, "Test payments are turned off.")
    payment = db.payments.find_one({"_id": payload.get("payment_id"), "user_id": user["_id"], "gateway": "test"})
    if not payment:
        raise HTTPException(404, "Payment not found.")
    if payment["status"] != "paid":
        _complete(payment, "test_" + payment["_id"][:12])
    return {"ok": True, "user": me_payload(db.users.find_one({"_id": user["_id"]}))}


@router.get("/membership/history")
def history(user=Depends(current_user)):
    rows = db.payments.find({"user_id": user["_id"], "status": "paid"}).sort("created_at", -1)
    return {"items": [
        {"id": p["_id"], "plan_name": p["plan_name"], "amount": p["amount"], "gateway": p.get("gateway"),
         "paid_at": p.get("paid_at"), "reference": p.get("gateway_payment_id")}
        for p in rows
    ]}
