"""
Transaction Categorisation Module (FR2 / Section 6.2.1 / Table 8.2)
Algorithm:
  1. User Correction Memory: if the user previously corrected this merchant, reuse that category immediately.
  2. TF-IDF features of merchant/description + Multinomial Logistic Regression (scikit-learn).
  3. LLM Fallback when top class probability p < τ (τ = 0.6) to resolve ambiguous descriptions.
  4. Evaluated with Macro-F1 on a held-out labelled transaction set (Target: Macro-F1 >= 0.85).
"""

import os
import re
import json
from typing import Dict, Any, List, Optional

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_recall_fscore_support

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "trained_models")
MODEL_FILE = os.path.join(MODEL_DIR, "categorizer.joblib")
CONFIDENCE_THRESHOLD_TAU = 0.60

ALLOWED_CATEGORIES = [
    "Food & Dining",
    "Transportation",
    "Shopping",
    "Entertainment",
    "Healthcare",
    "Education",
    "Bills & Utilities",
    "Income",
    "Savings",
    "Miscellaneous",
]

TRAINING_DATA = [
    # Food & Dining
    ("Swiggy food order biryani and beverages", "Food & Dining"),
    ("Swiggy lunch combo delivery", "Food & Dining"),
    ("Swiggy Instamart grocery delivery vegetables milk", "Food & Dining"),
    ("Zomato food delivery pizza dinner", "Food & Dining"),
    ("Zomato Media Private Limited order", "Food & Dining"),
    ("Starbucks coffee latte breakfast", "Food & Dining"),
    ("McDonalds meal burgers fries", "Food & Dining"),
    ("Dominos cheese burst pizza delivery", "Food & Dining"),
    ("Subway sandwich meal cafe", "Food & Dining"),
    ("KFC fried chicken bucket meal", "Food & Dining"),
    ("Blinkit instant grocery milk bread eggs", "Food & Dining"),
    ("Zepto grocery vegetables fruits", "Food & Dining"),
    ("BigBasket supermarket monthly grocery", "Food & Dining"),
    ("DMart grocery provisions supermarket", "Food & Dining"),
    ("Haldiram sweets snacks restaurant thali", "Food & Dining"),
    ("Cafe Coffee Day espresso cappuccino", "Food & Dining"),
    ("Burger King whopper meal combo", "Food & Dining"),
    ("Barbeque Nation buffet dinner restaurant", "Food & Dining"),
    ("Cream Stone ice cream dessert parlour", "Food & Dining"),
    ("Andhra Bhavan tiffins meals restaurant", "Food & Dining"),
    ("Bezawada Home Foods tiffin meals", "Food & Dining"),
    ("Local bakery fresh bread pastries", "Food & Dining"),

    # Transportation
    ("Uber ride to office airport cab", "Transportation"),
    ("Uber Premier taxi drop commute", "Transportation"),
    ("Ola cabs city ride auto commute", "Transportation"),
    ("Rapido bike taxi ride commute", "Transportation"),
    ("Shell petrol bunk fuel refill car", "Transportation"),
    ("Indian Oil petrol pump diesel fuel", "Transportation"),
    ("HPCL petrol station fuel top up", "Transportation"),
    ("BPCL petrol pump gas refill", "Transportation"),
    ("Metro rail smart card recharge transit", "Transportation"),
    ("Fastag highway toll plaza payment", "Transportation"),
    ("IRCTC railway train ticket booking", "Transportation"),
    ("IndiGo airline flight ticket booking", "Transportation"),
    ("RedBus intercity bus ticket booking", "Transportation"),
    ("Auto rickshaw cab fare transit", "Transportation"),
    ("Car service center oil change garage", "Transportation"),
    ("Airport parking fee vehicle", "Transportation"),

    # Shopping
    ("Amazon India electronics gadgets shopping", "Shopping"),
    ("Amazon marketplace headphones charger", "Shopping"),
    ("Flipkart smartphone electronics online shopping", "Shopping"),
    ("Myntra apparel clothing sneakers fashion", "Shopping"),
    ("Ajio online fashion clothing brand", "Shopping"),
    ("Zara retail mall dress blazer apparel", "Shopping"),
    ("H&M cotton shirt jeans clothing", "Shopping"),
    ("Nike India sports running shoes apparel", "Shopping"),
    ("Puma Sports shoes fitness gear", "Shopping"),
    ("Decathlon sports gym bag equipment", "Shopping"),
    ("Nykaa Fashion beauty cosmetics skincare", "Shopping"),
    ("Croma electronics laptop accessories", "Shopping"),
    ("Reliance Digital tablet accessories", "Shopping"),
    ("Ikea furniture desk chair home", "Shopping"),
    ("Savana fashion clothing retail", "Shopping"),
    ("Vee Mart retail shopping store", "Shopping"),
    ("Baba Bazar general store shopping", "Shopping"),

    # Entertainment
    ("Netflix monthly HD movie streaming subscription", "Entertainment"),
    ("Netflix India OTT subscription autopay", "Entertainment"),
    ("Spotify Premium music streaming autopay", "Entertainment"),
    ("Spotify family music streaming subscription", "Entertainment"),
    ("BookMyShow cinema movie tickets multiplex", "Entertainment"),
    ("District Movies cinema theatre tickets", "Entertainment"),
    ("Disney Hotstar VIP streaming subscription", "Entertainment"),
    ("YouTube Premium ad free streaming subscription", "Entertainment"),
    ("Amazon Prime Video movie streaming subscription", "Entertainment"),
    ("Apple Media Services digital subscription", "Entertainment"),
    ("Steam PC video game purchase", "Entertainment"),
    ("PVR Inox movie tickets popcorn cinema", "Entertainment"),
    ("Sony LIV sports streaming plan", "Entertainment"),
    ("PlayStation game pass console gaming", "Entertainment"),
    ("Concert live show event movie ticket", "Entertainment"),
    ("JioCinema movie streaming entertainment plan", "Entertainment"),

    # Healthcare
    ("Apollo Pharmacy prescription medicines tablets", "Healthcare"),
    ("Apollo Clinic doctor consultation medical checkup", "Healthcare"),
    ("MedPlus pharmacy medical store tablets drugs", "Healthcare"),
    ("Netmeds online medicine pharmacy healthcare delivery", "Healthcare"),
    ("Pharmeasy online pharmacy prescription medicines", "Healthcare"),
    ("Tata 1mg blood test diagnostic lab medical", "Healthcare"),
    ("Practo doctor consultation physician medical fee", "Healthcare"),
    ("Dr Lal Pathlabs pathology blood test lab report", "Healthcare"),
    ("Max Hospital clinical checkup medical bill", "Healthcare"),
    ("Dental clinic doctor checkup treatment fee", "Healthcare"),
    ("Star Health medical health insurance premium", "Healthcare"),
    ("The Fit Hub gym workout fitness membership", "Healthcare"),
    ("Cult Fit gym workout wellness fitness membership", "Healthcare"),
    ("Gold Gym fitness workout monthly membership", "Healthcare"),
    ("Opticians eye checkup medical spectacles", "Healthcare"),
    ("Physiotherapy clinic doctor healthcare session", "Healthcare"),

    # Education
    ("Coursera online course certificate study fee", "Education"),
    ("Udemy programming online course bootcamp", "Education"),
    ("College semester tuition university exam fee", "Education"),
    ("GITAM university hostel tuition exam fee", "Education"),
    ("Indian Institute of Technology workshop course fee", "Education"),
    ("Adda247 exam preparation online study course", "Education"),
    ("Unacademy exam preparation study course subscription", "Education"),
    ("Prasad Stationery books notebooks pens study", "Education"),
    ("Gandi Books and Stationery academic textbooks", "Education"),
    ("Pearson engineering textbook academic study guide", "Education"),
    ("AWS certification exam registration course fee", "Education"),
    ("Kindle ebook academic textbooks reading", "Education"),
    ("Xerox photocopy print college study notes", "Education"),
    ("NPTEL university exam registration fee", "Education"),
    ("Library college books academic fee", "Education"),
    ("edX online university course certificate", "Education"),

    # Bills & Utilities
    ("BESCOM electricity board monthly power bill", "Bills & Utilities"),
    ("Tata Power electricity monthly utility bill", "Bills & Utilities"),
    ("Adani Electricity residential power utility bill", "Bills & Utilities"),
    ("TSSPDCL electricity utility power bill payment", "Bills & Utilities"),
    ("Airtel Xstream Fiber broadband wifi internet bill", "Bills & Utilities"),
    ("Jio Fiber broadband internet wifi monthly bill", "Bills & Utilities"),
    ("ACT Fibernet wifi broadband internet bill", "Bills & Utilities"),
    ("Airtel prepaid mobile phone recharge cellular bill", "Bills & Utilities"),
    ("Jio postpaid mobile phone recharge utility bill", "Bills & Utilities"),
    ("Vi Vodafone Idea mobile phone postpaid bill", "Bills & Utilities"),
    ("Indane LPG cooking gas cylinder utility refill", "Bills & Utilities"),
    ("HP Gas LPG cooking gas cylinder bill", "Bills & Utilities"),
    ("House rent monthly apartment landlord transfer", "Bills & Utilities"),
    ("Apartment maintenance society monthly rent charges", "Bills & Utilities"),
    ("Municipal water supply monthly utility bill", "Bills & Utilities"),
    ("DTH Tata Play cable utility recharge bill", "Bills & Utilities"),

    # Income
    ("Monthly salary credit direct deposit employer payroll", "Income"),
    ("Salary deposit software engineering monthly payroll credit", "Income"),
    ("NEFT salary credit company payroll deposit", "Income"),
    ("Freelance client project payment invoice credit", "Income"),
    ("Consulting freelance payment invoice credit deposit", "Income"),
    ("Internship monthly stipend credit deposit", "Income"),
    ("Student internship stipend bank credit", "Income"),
    ("Stock dividend payout equity income credit", "Income"),
    ("Bank savings account interest payout credited", "Income"),
    ("Annual performance bonus salary payout credit", "Income"),
    ("Merchant order refund payout credited back", "Income"),
    ("Scholarship university grant credit deposit", "Income"),
    ("Cashback reward credit bank refund", "Income"),
    ("Part time tutoring income payment credit", "Income"),

    # Savings
    ("Mutual Fund SIP Zerodha Nifty index savings investment", "Savings"),
    ("Zerodha Coin mutual fund SIP monthly savings", "Savings"),
    ("Groww Invest Tech mutual fund SIP savings", "Savings"),
    ("Groww index fund SIP monthly savings deposit", "Savings"),
    ("PPF public provident fund savings deposit", "Savings"),
    ("SBI PPF public provident fund savings transfer", "Savings"),
    ("Recurring deposit RD bank monthly savings", "Savings"),
    ("HDFC recurring deposit monthly savings transfer", "Savings"),
    ("Fixed deposit FD term bank savings deposit", "Savings"),
    ("ICICI fixed deposit term savings transfer", "Savings"),
    ("NPS national pension scheme savings deposit", "Savings"),
    ("Emergency fund monthly bank transfer savings", "Savings"),
    ("Goal savings monthly emergency fund transfer", "Savings"),
    ("Sovereign Gold Bond savings investment deposit", "Savings"),
]


def normalize_merchant_key(text: str) -> str:
    """Canonical merchant key used to store and reuse user category corrections."""
    s = (text or "").lower()
    s = re.sub(r"^(?:paid to|payment to|received from|upi[-/ ]?|pos[-/ ]?)\s*", "", s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    # Keep first 3 meaningful tokens to match slight narration variations
    tokens = [t for t in s.split() if len(t) > 1][:3]
    return " ".join(tokens) if tokens else s


def preprocess_text(text: str) -> str:
    text = (text or "").lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


class TransactionClassifier:
    def __init__(self, tau: float = CONFIDENCE_THRESHOLD_TAU):
        self.tau = tau
        self.is_trained = False
        self.evaluation_metrics: Dict[str, Any] = {}
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            min_df=1,
            sublinear_tf=True,
            stop_words="english",
        )
        self.classifier = LogisticRegression(
            max_iter=1000,
            C=6.0,
            random_state=42,
        )
        self.train_model()

    def train_model(self):
        os.makedirs(MODEL_DIR, exist_ok=True)
        texts = [preprocess_text(item[0]) for item in TRAINING_DATA]
        labels = [item[1] for item in TRAINING_DATA]

        X_train, X_test, y_train, y_test = train_test_split(
            texts, labels, test_size=0.22, random_state=42, stratify=labels
        )

        X_train_vec = self.vectorizer.fit_transform(X_train)
        self.classifier.fit(X_train_vec, y_train)

        X_test_vec = self.vectorizer.transform(X_test)
        y_pred = self.classifier.predict(X_test_vec)

        acc = accuracy_score(y_test, y_pred)
        macro_prec, macro_rec, macro_f1, _ = precision_recall_fscore_support(
            y_test, y_pred, average="macro", zero_division=0
        )
        weighted_f1 = precision_recall_fscore_support(
            y_test, y_pred, average="weighted", zero_division=0
        )[2]

        self.evaluation_metrics = {
            "accuracy": round(float(acc), 4),
            "precision": round(float(macro_prec), 4),
            "recall": round(float(macro_rec), 4),
            "macro_f1": round(float(macro_f1), 4),
            "f1_score": round(float(macro_f1), 4),  # Report Table 4.3 uses Macro-F1 >= 0.85
            "weighted_f1": round(float(weighted_f1), 4),
            "tau_threshold": self.tau,
            "training_samples": len(X_train),
            "testing_samples": len(X_test),
            "classes": list(self.classifier.classes_),
        }

        # Refit on full corpus for production inference
        full_vec = self.vectorizer.fit_transform(texts)
        self.classifier.fit(full_vec, labels)
        self.is_trained = True

        try:
            joblib.dump(
                {
                    "vectorizer": self.vectorizer,
                    "classifier": self.classifier,
                    "metrics": self.evaluation_metrics,
                },
                MODEL_FILE,
            )
        except Exception:
            pass

    def _resolve_with_llm(self, description: str) -> Optional[Dict[str, Any]]:
        """
        Table 8.2 Hybrid Fallback: resolves ambiguous merchant descriptions via LLM
        ONLY when TF-IDF + Logistic Regression confidence p < τ (0.6).
        """
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return None

        try:
            from google import genai
            from google.genai import types

            model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
            client = genai.Client(api_key=api_key)
            prompt = (
                "Classify this personal finance transaction description into exactly ONE category from:\n"
                f"{', '.join(ALLOWED_CATEGORIES)}.\n"
                f"Description: {description}\n"
                'Return strict JSON: {"category": "<category>", "reason": "<short 1-line reason>"}'
            )
            resp = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0,
                    response_mime_type="application/json",
                ),
            )
            data = json.loads((resp.text or "").strip())
            cat = str(data.get("category") or "").strip()
            if cat in ALLOWED_CATEGORIES:
                return {
                    "category": cat,
                    "confidence": 0.85,
                    "keywords": [],
                    "method": "llm_fallback",
                    "reason": str(data.get("reason") or f"Resolved ambiguous merchant via LLM (ML p < {self.tau})"),
                }
        except Exception:
            return None
        return None

    def predict(
        self,
        description: str,
        user_rules: Optional[Dict[str, str]] = None,
        allow_llm_fallback: bool = True,
    ) -> Dict[str, Any]:
        if not self.is_trained:
            self.train_model()

        # 1. Reuse stored user category correction (FR2)
        merchant_key = normalize_merchant_key(description)
        if user_rules and merchant_key and merchant_key in user_rules:
            saved_cat = user_rules[merchant_key]
            return {
                "category": saved_cat,
                "confidence": 1.0,
                "keywords": [merchant_key],
                "method": "user_correction_rule",
                "reason": f"Applied your saved category rule for '{merchant_key}' → {saved_cat}",
            }

        clean_text = preprocess_text(description)
        if not clean_text:
            return {
                "category": "Miscellaneous",
                "confidence": 0.5,
                "keywords": [],
                "method": "default",
                "reason": "Empty description; defaulted to Miscellaneous",
            }

        # 2. TF-IDF + Logistic Regression
        vec = self.vectorizer.transform([clean_text])
        pred_label = str(self.classifier.predict(vec)[0])
        probs = self.classifier.predict_proba(vec)[0]
        class_idx = list(self.classifier.classes_).index(pred_label)
        confidence = round(float(probs[class_idx]), 3)

        feature_names = self.vectorizer.get_feature_names_out()
        nz_indices = vec.nonzero()[1]
        tokens_found = [str(feature_names[i]) for i in nz_indices]

        # 3. Hybrid LLM fallback when p < τ (0.6)
        if confidence < self.tau and allow_llm_fallback:
            llm_res = self._resolve_with_llm(description)
            if llm_res:
                return llm_res

        return {
            "category": pred_label if tokens_found or confidence >= 0.35 else "Miscellaneous",
            "confidence": confidence,
            "keywords": tokens_found[:4],
            "method": "tfidf_logistic_regression",
            "needs_llm_or_review": confidence < self.tau,
            "reason": (
                f"TF-IDF + Logistic Regression matched tokens: {', '.join(tokens_found[:3])} (p={confidence:.2f})"
                if tokens_found
                else f"Low-confidence merchant pattern (p={confidence:.2f} < τ={self.tau}); you can correct and save this rule"
            ),
        }

    def get_metrics(self) -> Dict[str, Any]:
        return dict(self.evaluation_metrics)


classifier = TransactionClassifier()
