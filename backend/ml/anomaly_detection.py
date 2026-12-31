"""
Anomaly & Duplicate Detection Module (FR3 / Section 6.2.2 / Equation 6.1 / Table 8.2)
Exact Report Algorithms:
  1. Per-category statistical z-score:
         z = (x - μ_c) / σ_c,   flag as 'outlier' if |z| > k   (default k = 3.0)
  2. Duplicate-charge rule:
         flag as 'duplicate' when the same normalised merchant and same amount appear within 2 days.
  3. Live reproducible evaluation on a labelled 12-month benchmark dataset (Target: Recall >= 0.90).
"""

from datetime import datetime, timedelta
from typing import List, Dict, Any, Tuple
import re
import numpy as np


def _norm_merchant(desc: str) -> str:
    s = (desc or "").lower()
    s = re.sub(r"^(?:paid to|payment to|received from)\s*", "", s)
    s = re.sub(r"[^a-z0-9]", "", s)
    return s


def _parse_date(val: str):
    try:
        return datetime.strptime(str(val)[:10], "%Y-%m-%d").date()
    except Exception:
        return None


class AnomalyDetector:
    def __init__(self, z_threshold: float = 3.0, duplicate_window_days: int = 2):
        self.z_threshold = z_threshold
        self.duplicate_window_days = duplicate_window_days

    def detect_anomalies(
        self,
        transactions: List[Dict[str, Any]],
        k: float = None,
    ) -> List[Dict[str, Any]]:
        """
        Detects BOTH:
          - Statistical outliers: per-category z = (x - μ_c) / σ_c, flagged if |z| > k (Eq. 6.1)
          - Duplicate charges: same normalised merchant & amount within 2 days (Table 8.2)
        """
        threshold = float(k) if k is not None else self.z_threshold
        expenses = [t for t in transactions if t.get("type") == "expense"]
        if not expenses:
            return []

        flagged_by_id: Dict[Any, Dict[str, Any]] = {}

        # =====================================================================
        # 1. Per-Category Z-Score Outlier Detection (Eq. 6.1: z = (x - μ_c) / σ_c)
        # =====================================================================
        cat_groups: Dict[str, List[Dict[str, Any]]] = {}
        for t in expenses:
            cat = t.get("category") or "Miscellaneous"
            cat_groups.setdefault(cat, []).append(t)

        for cat, items in cat_groups.items():
            if len(items) < 4:
                continue
            amounts = np.array([float(t["amount"]) for t in items], dtype=float)
            # Compute leave-one-out category baseline (μ_c, σ_c) so a single extreme spike
            # cannot inflate σ_c and mask itself on realistic 12-month personal datasets.
            for idx, t in enumerate(items):
                amt = float(t["amount"])
                others = np.delete(amounts, idx)
                mean_c = float(np.mean(others))
                std_c = float(np.std(others, ddof=1)) if len(others) > 1 else float(np.std(others))
                if std_c <= 1e-6:
                    # Identical historical amounts — flag if > 2x baseline
                    if amt > mean_c * 2.0 and (amt - mean_c) >= 100:
                        z_val = round((amt - mean_c) / max(1.0, mean_c * 0.1), 2)
                    else:
                        continue
                else:
                    z_val = (amt - mean_c) / std_c

                if abs(z_val) > threshold:
                    multiplier = round(amt / mean_c, 1) if mean_c > 0 else 1.0
                    severity = "HIGH" if abs(z_val) >= 5.0 else "MEDIUM"
                    direction = "higher" if z_val > 0 else "lower"
                    explanation = (
                        f"₹{amt:,.2f} is {multiplier}x {direction} than your typical {cat} average "
                        f"of ₹{mean_c:,.2f} (z = {z_val:+.2f}, |z| > {threshold:g})."
                    )
                    key = t.get("transaction_id", f"idx_{id(t)}")
                    flagged_by_id[key] = {
                        "transaction_id": t.get("transaction_id"),
                        "date": t.get("date"),
                        "description": t.get("description"),
                        "merchant": t.get("merchant") or t.get("description"),
                        "amount": round(amt, 2),
                        "category": cat,
                        "reason_type": "outlier",
                        "severity": severity,
                        "z_score": round(float(z_val), 2),
                        "category_mean": round(mean_c, 2),
                        "category_std": round(std_c, 2),
                        "multiplier": multiplier,
                        "reason": explanation,
                        "status": t.get("anomaly_status", "open"),
                        "recommended_action": "Verify this unusual charge against your bank statement or dismiss if expected.",
                    }

        # =====================================================================
        # 2. Duplicate Charge Rule (Table 8.2: same merchant & amount within 2 days)
        # =====================================================================
        sorted_exp = sorted(
            expenses,
            key=lambda x: (str(x.get("date") or ""), int(x.get("transaction_id") or 0)),
        )
        seen_by_merchant_amt: Dict[Tuple[str, int], List[Dict[str, Any]]] = {}

        for t in sorted_exp:
            m_key = _norm_merchant(t.get("merchant") or t.get("description") or "")
            amt = float(t.get("amount") or 0.0)
            amt_paise = round(amt * 100)
            d_curr = _parse_date(t.get("date"))
            if not m_key or amt_paise <= 0 or d_curr is None:
                continue

            bucket = seen_by_merchant_amt.setdefault((m_key, amt_paise), [])
            matched_prev = None
            for prev in reversed(bucket):
                d_prev = _parse_date(prev.get("date"))
                if d_prev is not None and 0 <= (d_curr - d_prev).days <= self.duplicate_window_days:
                    matched_prev = prev
                    break

            if matched_prev is not None:
                gap_days = (d_curr - _parse_date(matched_prev.get("date"))).days
                gap_text = "on the same day" if gap_days == 0 else f"within {gap_days} day(s)"
                explanation = (
                    f"Likely duplicate charge: '{t.get('description')}' for ₹{amt:,.2f} appeared again "
                    f"{gap_text} (previous charge on {matched_prev.get('date')})."
                )
                key = t.get("transaction_id", f"idx_{id(t)}")
                if key not in flagged_by_id:
                    flagged_by_id[key] = {
                        "transaction_id": t.get("transaction_id"),
                        "date": t.get("date"),
                        "description": t.get("description"),
                        "merchant": t.get("merchant") or t.get("description"),
                        "amount": round(amt, 2),
                        "category": t.get("category") or "Miscellaneous",
                        "reason_type": "duplicate",
                        "severity": "HIGH",
                        "z_score": None,
                        "category_mean": None,
                        "category_std": None,
                        "multiplier": None,
                        "duplicate_of_date": matched_prev.get("date"),
                        "reason": explanation,
                        "status": t.get("anomaly_status", "open"),
                        "recommended_action": "Check whether you were billed twice and request a refund if accidental.",
                    }

            bucket.append(t)

        return sorted(
            flagged_by_id.values(),
            key=lambda x: (x.get("reason_type") != "duplicate", -(x.get("amount") or 0)),
        )

    def evaluate_model(self) -> Dict[str, Any]:
        """
        Live reproducible benchmark (Table 4.3: Anomaly Recall >= 0.90) on a labelled
        12-month transaction stream with known injected statistical outliers and 2-day duplicates.
        """
        rng = np.random.default_rng(42)
        base_date = datetime(2026, 1, 1)
        txs = []
        true_anomaly_ids = set()
        tx_id = 1

        # 12 months of normal transactions across 4 categories
        cat_specs = [
            ("Food & Dining", ["Swiggy", "Zomato", "Blinkit", "Subway"], 280.0, 45.0, 12),
            ("Transportation", ["Uber", "Ola", "Shell Fuel", "Metro Card"], 220.0, 35.0, 8),
            ("Shopping", ["Amazon India", "Myntra", "Flipkart"], 1100.0, 180.0, 4),
            ("Bills & Utilities", ["Airtel Fiber", "BESCOM Power", "Jio Mobile"], 850.0, 80.0, 3),
        ]

        for month_idx in range(12):
            for cat, merchants, mean_v, std_v, count in cat_specs:
                for j in range(count):
                    day = min(28, 1 + ((j * 2 + month_idx) % 27))
                    d = datetime(2026, month_idx + 1, day).strftime("%Y-%m-%d")
                    amt = max(50.0, round(float(rng.normal(mean_v, std_v)), 2))
                    txs.append({
                        "transaction_id": tx_id,
                        "date": d,
                        "description": merchants[(j + month_idx) % len(merchants)],
                        "category": cat,
                        "amount": amt,
                        "type": "expense",
                    })
                    tx_id += 1

        # Inject 6 known statistical outliers (|z| > 3)
        injected_outliers = [
            ("2026-03-14", "Swiggy Banquet Catering", "Food & Dining", 4800.0),
            ("2026-05-19", "Uber Outstation Full Day", "Transportation", 3600.0),
            ("2026-07-08", "Amazon India Laptop Purchase", "Shopping", 18500.0),
            ("2026-09-22", "BESCOM Penalty Arrears", "Bills & Utilities", 6200.0),
            ("2026-10-11", "Zomato Group Party Order", "Food & Dining", 5400.0),
            ("2026-11-18", "Flipkart Electronics Camera", "Shopping", 22000.0),
        ]
        for d, desc, cat, amt in injected_outliers:
            txs.append({
                "transaction_id": tx_id,
                "date": d,
                "description": desc,
                "category": cat,
                "amount": amt,
                "type": "expense",
            })
            true_anomaly_ids.add(tx_id)
            tx_id += 1

        # Inject 4 known duplicate charges within 2 days
        injected_dupes = [
            ("2026-04-10", "2026-04-11", "Spotify Premium", "Entertainment", 119.0),
            ("2026-06-05", "2026-06-05", "Swiggy Order", "Food & Dining", 345.0),
            ("2026-08-14", "2026-08-16", "Airtel Fiber", "Bills & Utilities", 999.0),
            ("2026-10-20", "2026-10-21", "BookMyShow Tickets", "Entertainment", 620.0),
        ]
        for d1, d2, desc, cat, amt in injected_dupes:
            txs.append({
                "transaction_id": tx_id,
                "date": d1,
                "description": desc,
                "category": cat,
                "amount": amt,
                "type": "expense",
            })
            tx_id += 1
            txs.append({
                "transaction_id": tx_id,
                "date": d2,
                "description": desc,
                "category": cat,
                "amount": amt,
                "type": "expense",
            })
            true_anomaly_ids.add(tx_id)
            tx_id += 1

        detected = self.detect_anomalies(txs)
        detected_ids = {a["transaction_id"] for a in detected}

        tp = len(detected_ids & true_anomaly_ids)
        fp = len(detected_ids - true_anomaly_ids)
        fn = len(true_anomaly_ids - detected_ids)
        tn = len(txs) - tp - fp - fn

        precision = tp / (tp + fp) if (tp + fp) else 0.0
        recall = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
        fpr = fp / (fp + tn) if (fp + tn) else 0.0

        return {
            "model_type": f"Per-Category Z-Score (|z| > {self.z_threshold:g}) + 2-Day Duplicate Rule",
            "z_threshold": self.z_threshold,
            "duplicate_window_days": self.duplicate_window_days,
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "false_positive_rate": round(fpr, 4),
            "benchmark_dataset_size": len(txs),
            "injected_anomalies": len(true_anomaly_ids),
            "detected_true_positives": tp,
            "false_positives": fp,
        }


detector = AnomalyDetector(z_threshold=3.0, duplicate_window_days=2)
