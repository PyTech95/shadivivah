"""Drop-down lists used by registration, profile editing and search.

Edit these lists to add or remove options. The frontend reads them from /api/meta,
so nothing else needs to change.
"""

PROFILE_FOR = ["Self", "Son", "Daughter", "Brother", "Sister", "Relative", "Friend"]

RELIGIONS = ["Hindu", "Muslim", "Sikh", "Christian", "Jain", "Buddhist", "Parsi", "Other"]

CASTES = {
    "Hindu": [
        "Agarwal", "Arora", "Baniya", "Bhumihar", "Brahmin", "Gupta", "Jat", "Kayastha", "Khatri",
        "Kshatriya", "Kurmi", "Kushwaha", "Maratha", "Maheshwari", "Nai", "Patel", "Rajput", "Sindhi",
        "Sonar", "Teli", "Vaishya", "Vishwakarma", "Yadav", "Other",
    ],
    "Muslim": ["Ansari", "Pathan", "Qureshi", "Sheikh", "Shia", "Sunni", "Syed", "Other"],
    "Sikh": ["Arora", "Jat", "Khatri", "Ramgarhia", "Saini", "Other"],
    "Christian": ["Catholic", "Orthodox", "Protestant", "Other"],
    "Jain": ["Digambar", "Shwetambar", "Other"],
    "Buddhist": ["Mahayana", "Neo-Buddhist", "Theravada", "Other"],
    "Parsi": ["Irani", "Parsi"],
    "Other": ["Other"],
}

MOTHER_TONGUES = [
    "Hindi", "Bhojpuri", "Maithili", "Magahi", "Punjabi", "Haryanvi", "Rajasthani", "Urdu", "Bengali",
    "Marathi", "Gujarati", "Odia", "Assamese", "Nepali", "Sindhi", "Konkani", "Tamil", "Telugu",
    "Kannada", "Malayalam", "English", "Other",
]

MARITAL_STATUS = ["Never married", "Divorced", "Widowed", "Awaiting divorce", "Annulled"]

EDUCATION = [
    "High school", "Diploma", "B.A.", "B.Com", "B.Sc", "B.Tech / B.E.", "BBA", "BCA", "MBBS", "BDS",
    "B.Ed", "LLB", "CA / CS", "M.A.", "M.Com", "M.Sc", "M.Tech / M.E.", "MBA / PGDM", "MCA", "MD / MS",
    "PhD", "Other",
]

PROFESSIONS = [
    "Software professional", "Engineer", "Doctor", "Nurse / Healthcare", "Teacher / Professor",
    "Banking professional", "Chartered accountant", "Government employee", "Civil services",
    "Defence services", "Police", "Lawyer", "Business owner", "Self employed", "Sales / Marketing",
    "HR professional", "Designer", "Journalist / Media", "Farmer / Agriculture", "Student",
    "Not working", "Other",
]

EMPLOYED_IN = ["Private sector", "Government / PSU", "Business", "Self employed", "Defence", "Not working"]

# Stored as the numeric code so "income at least X" searches work.
INCOME_BANDS = [
    {"code": 0, "label": "No income"},
    {"code": 1, "label": "Up to ₹2 lakh"},
    {"code": 2, "label": "₹2 – 4 lakh"},
    {"code": 3, "label": "₹4 – 7 lakh"},
    {"code": 4, "label": "₹7 – 10 lakh"},
    {"code": 5, "label": "₹10 – 15 lakh"},
    {"code": 6, "label": "₹15 – 25 lakh"},
    {"code": 7, "label": "₹25 – 50 lakh"},
    {"code": 8, "label": "₹50 lakh and above"},
]

DIET = ["Vegetarian", "Non-vegetarian", "Eggetarian", "Jain", "Vegan"]
HABIT = ["No", "Occasionally", "Yes"]
# Interests a member can pick for their profile. Together with "Non-smoker" and "Vegetarian", which are worked
# out from the smoking and diet answers, they are the lifestyle labels shown on cards and used as filters.
INTERESTS = [
    "Fitness & outdoors", "Pet friendly", "Design & Tech", "Travel", "Food & cooking", "Music",
    "Reading", "Movies", "Sports", "Spiritual", "Art & craft", "Volunteering",
]
LIFESTYLE = ["Non-smoker", "Vegetarian"] + INTERESTS
MANGLIK = ["No", "Yes", "Anshik (partial)", "Don't know"]
RASHI = [
    "Mesh (Aries)", "Vrishabh (Taurus)", "Mithun (Gemini)", "Kark (Cancer)", "Singh (Leo)",
    "Kanya (Virgo)", "Tula (Libra)", "Vrishchik (Scorpio)", "Dhanu (Sagittarius)", "Makar (Capricorn)",
    "Kumbh (Aquarius)", "Meen (Pisces)",
]

FAMILY_TYPE = ["Joint", "Nuclear"]
FAMILY_VALUES = ["Traditional", "Moderate", "Liberal"]
FAMILY_STATUS = ["Middle class", "Upper middle class", "Affluent"]

STATES = {
    "Bihar": ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia", "Begusarai", "Arrah"],
    "Uttar Pradesh": ["Lucknow", "Kanpur", "Varanasi", "Prayagraj", "Noida", "Ghaziabad", "Agra", "Gorakhpur", "Meerut", "Bareilly"],
    "Delhi": ["New Delhi", "Dwarka", "Rohini"],
    "Haryana": ["Gurugram", "Faridabad", "Karnal", "Hisar", "Panipat", "Rohtak"],
    "Jharkhand": ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro"],
    "Madhya Pradesh": ["Bhopal", "Indore", "Gwalior", "Jabalpur", "Ujjain"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner"],
    "Punjab": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Mohali"],
    "Chandigarh": ["Chandigarh"],
    "Uttarakhand": ["Dehradun", "Haridwar", "Haldwani"],
    "Chhattisgarh": ["Raipur", "Bhilai", "Bilaspur"],
    "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane"],
    "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot"],
    "West Bengal": ["Kolkata", "Siliguri", "Durgapur"],
    "Odisha": ["Bhubaneswar", "Cuttack"],
    "Himachal Pradesh": ["Shimla", "Solan"],
    "Jammu and Kashmir": ["Jammu", "Srinagar"],
    "Karnataka": ["Bengaluru", "Mysuru"],
    "Telangana": ["Hyderabad"],
    "Andhra Pradesh": ["Visakhapatnam", "Vijayawada"],
    "Tamil Nadu": ["Chennai", "Coimbatore"],
    "Kerala": ["Kochi", "Thiruvananthapuram"],
    "Assam": ["Guwahati"],
    "Goa": ["Panaji"],
    "Outside India": [],
}

HEIGHT_MIN_CM = 137  # 4 ft 6 in
HEIGHT_MAX_CM = 213  # 7 ft

# Legal age of marriage in India
MIN_AGE = {"female": 18, "male": 21}


def all_castes():
    out = []
    for values in CASTES.values():
        for v in values:
            if v not in out:
                out.append(v)
    return out


def as_dict():
    return {
        "profile_for": PROFILE_FOR,
        "religions": RELIGIONS,
        "castes": CASTES,
        "mother_tongues": MOTHER_TONGUES,
        "marital_status": MARITAL_STATUS,
        "education": EDUCATION,
        "professions": PROFESSIONS,
        "employed_in": EMPLOYED_IN,
        "income_bands": INCOME_BANDS,
        "diet": DIET,
        "habit": HABIT,
        "interests": INTERESTS,
        "lifestyle": LIFESTYLE,
        "manglik": MANGLIK,
        "rashi": RASHI,
        "family_type": FAMILY_TYPE,
        "family_values": FAMILY_VALUES,
        "family_status": FAMILY_STATUS,
        "states": STATES,
        "height_min_cm": HEIGHT_MIN_CM,
        "height_max_cm": HEIGHT_MAX_CM,
        "min_age": MIN_AGE,
    }
