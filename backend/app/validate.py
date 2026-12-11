"""Input cleaning for registration, profile and partner-preference forms."""
import re
from datetime import date

from fastapi import HTTPException

from . import masters as M
from .utils import age_from_dob

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
MOBILE_RE = re.compile(r"^[6-9]\d{9}$")

LABELS = {
    "height_cm": "height", "annual_income": "annual income", "marital_status": "marital status",
    "mother_tongue": "mother tongue", "employed_in": "employed in", "family_type": "family type",
    "family_values": "family values", "family_status": "family status", "profile_for": "profile for",
}

# field -> ("str", max length) | ("choice", options) | ("int", min, max)
PROFILE_SPEC = {
    "name": ("str", 60),
    "profile_for": ("choice", M.PROFILE_FOR),
    "height_cm": ("int", 120, 220),
    "marital_status": ("choice", M.MARITAL_STATUS),
    "religion": ("choice", M.RELIGIONS),
    "caste": ("str", 40),
    "sub_caste": ("str", 40),
    "gotra": ("str", 40),
    "mother_tongue": ("choice", M.MOTHER_TONGUES),
    "manglik": ("choice", M.MANGLIK),
    "state": ("choice", list(M.STATES.keys())),
    "city": ("str", 40),
    "education": ("choice", M.EDUCATION),
    "education_detail": ("str", 80),
    "profession": ("choice", M.PROFESSIONS),
    "employed_in": ("choice", M.EMPLOYED_IN),
    "company": ("str", 80),
    "annual_income": ("int", 0, 8),
    "diet": ("choice", M.DIET),
    "smoke": ("choice", M.HABIT),
    "drink": ("choice", M.HABIT),
    "about": ("str", 1500),
    "interests": ("list", M.INTERESTS, 6),
    "ideal_sunday": ("str", 200),
    "looking_for": ("str", 400),
    "father_occupation": ("str", 60),
    "mother_occupation": ("str", 60),
    "brothers": ("int", 0, 12),
    "sisters": ("int", 0, 12),
    "family_type": ("choice", M.FAMILY_TYPE),
    "family_values": ("choice", M.FAMILY_VALUES),
    "family_status": ("choice", M.FAMILY_STATUS),
    "family_city": ("str", 40),
    "birth_time": ("str", 10),
    "birth_place": ("str", 40),
    "rashi": ("choice", M.RASHI),
}

PARTNER_LISTS = {
    "marital_status": M.MARITAL_STATUS,
    "religion": M.RELIGIONS,
    "caste": None,  # free list, depends on religion
    "mother_tongue": M.MOTHER_TONGUES,
    "education": M.EDUCATION,
    "profession": M.PROFESSIONS,
    "state": list(M.STATES.keys()),
    "diet": M.DIET,
}


def _label(key):
    return LABELS.get(key, key.replace("_", " "))


def _bad(msg):
    raise HTTPException(422, msg)


def clean_profile(data: dict) -> dict:
    """Keep only known profile fields, with values checked against the master lists."""
    out = {}
    for key, value in (data or {}).items():
        spec = PROFILE_SPEC.get(key)
        if not spec:
            continue
        kind = spec[0]
        if kind == "list":
            picked = [v for v in (value if isinstance(value, list) else []) if v in spec[1]]
            out[key] = list(dict.fromkeys(picked))[: spec[2]]
            continue
        if value is None or value == "":
            out[key] = None
            continue
        if kind == "str":
            text = str(value).strip()
            if len(text) > spec[1]:
                _bad(f"{_label(key).capitalize()} can be at most {spec[1]} characters.")
            out[key] = text or None
        elif kind == "choice":
            if value not in spec[1]:
                _bad(f"Choose a valid option for {_label(key)}.")
            out[key] = value
        elif kind == "int":
            try:
                number = int(value)
            except (TypeError, ValueError):
                _bad(f"{_label(key).capitalize()} must be a number.")
            if not spec[1] <= number <= spec[2]:
                _bad(f"{_label(key).capitalize()} must be between {spec[1]} and {spec[2]}.")
            out[key] = number
    if "name" in out and not out["name"]:
        _bad("Name cannot be empty.")
    return out


def _opt_int(data, key, lo, hi):
    value = data.get(key)
    if value in (None, "", 0, "0"):
        return None
    try:
        number = int(value)
    except (TypeError, ValueError):
        _bad(f"{_label(key).capitalize()} must be a number.")
    return max(lo, min(hi, number))


def clean_partner(data: dict) -> dict:
    data = data or {}
    out = {
        "age_min": _opt_int(data, "age_min", 18, 70),
        "age_max": _opt_int(data, "age_max", 18, 70),
        "height_min": _opt_int(data, "height_min", 120, 220),
        "height_max": _opt_int(data, "height_max", 120, 220),
        "income_min": _opt_int(data, "income_min", 0, 8),
    }
    for lo, hi in (("age_min", "age_max"), ("height_min", "height_max")):
        if out[lo] and out[hi] and out[lo] > out[hi]:
            out[lo], out[hi] = out[hi], out[lo]
    manglik = data.get("manglik") or "Any"
    out["manglik"] = manglik if manglik in (["Any"] + M.MANGLIK) else "Any"
    for key, allowed in PARTNER_LISTS.items():
        values = data.get(key) or []
        if not isinstance(values, list):
            values = [values]
        cleaned = []
        for v in values[:40]:
            v = str(v).strip()[:40]
            if v and (allowed is None or v in allowed) and v not in cleaned:
                cleaned.append(v)
        out[key] = cleaned
    out["about_partner"] = (str(data.get("about_partner") or "").strip()[:600]) or None
    return out


def clean_email(value):
    email = str(value or "").strip().lower()
    if not EMAIL_RE.match(email) or len(email) > 120:
        _bad("Enter a valid email address.")
    return email


def clean_mobile(value):
    digits = re.sub(r"\D", "", str(value or ""))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not MOBILE_RE.match(digits):
        _bad("Enter a valid 10-digit mobile number.")
    return digits


def clean_password(value):
    password = str(value or "")
    if len(password) < 8:
        _bad("Password must be at least 8 characters.")
    if len(password) > 72:
        _bad("Password can be at most 72 characters.")
    return password


def clean_gender(value):
    if value not in ("male", "female"):
        _bad("Choose bride or groom.")
    return value


def clean_dob(value, gender):
    try:
        d = date.fromisoformat(str(value))
    except Exception:
        _bad("Enter a valid date of birth.")
    age = age_from_dob(d.isoformat())
    minimum = M.MIN_AGE[gender]
    if age < minimum:
        who = "A bride" if gender == "female" else "A groom"
        _bad(f"{who} must be at least {minimum} years old to register.")
    if age > 80:
        _bad("Enter a valid date of birth.")
    return d.isoformat()
