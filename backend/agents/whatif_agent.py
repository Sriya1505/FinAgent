"""
What-If Simulator Specialist Agent (Table 6.1 / Section 6.2.6 / Figure 7.6)
Parses natural-language what-if queries (e.g. "What if I cut dining-out spending by 20%?"
or "Can I afford a ₹4,000 monthly payment?") and recomputes budget, surplus, and goal months
deterministically on a copy of the user's data.
"""

import re
from datetime import datetime
from typing import List, Dict, Any
from services.finance_engine import FinancialEngine

CATEGORY_SYNONYMS = {
    "Food & Dining": ["food", "dining", "dining-out", "restaurant", "swiggy", "zomato", "grocery", "groceries", "eating"],
    "Shopping": ["shopping", "clothes", "apparel", "amazon", "flipkart", "fashion"],
    "Transportation": ["transport", "transportation", "travel", "uber", "ola", "cab", "fuel", "commute"],
    "Entertainment": ["entertainment", "movies", "netflix", "spotify", "streaming", "gaming"],
    "Bills & Utilities": ["bills", "utilities", "electricity", "internet", "rent", "mobile"],
    "Healthcare": ["health", "healthcare", "medical", "pharmacy", "gym"],
    "Education": ["education", "courses", "books", "tuition"],
    "Miscellaneous": ["misc", "miscellaneous", "other"],
}


class WhatIfAgent:
    def __init__(self):
        self.name = "What-If Simulator Agent"
        self.role = "Simulates spending cuts or new monthly commitments on a copy of user data"

    def parse_scenario_from_query(self, query: str) -> Dict[str, Any]:
        q = (query or "").lower()
        reductions: Dict[str, float] = {}
        extra_monthly = 0.0

        # Detect percentage cut (e.g. "cut dining by 20%", "reduce shopping 15%")
        pct_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:%|percent|per\s+cent)", q)
        pct = float(pct_match.group(1)) if pct_match else 0.0

        matched_cats = []
        for canonical, keywords in CATEGORY_SYNONYMS.items():
            if any(k in q for k in keywords):
                matched_cats.append(canonical)

        if pct > 0:
            if matched_cats:
                for cat in matched_cats:
                    reductions[cat] = min(100.0, pct)
            else:
                # Default to top discretionary categories if none named
                reductions["Food & Dining"] = min(100.0, pct)

        # Detect hypothetical new monthly payment ("afford a ₹5,000 monthly payment")
        if any(w in q for w in ["afford", "emi", "monthly payment", "subscription of", "new rent", "extra"]):
            amt_match = re.search(r"(?:₹|rs\.?|inr)?\s*([0-9]+(?:,[0-9]+)*(?:\.\d+)?)", q)
            if amt_match and not pct_match:
                try:
                    extra_monthly = float(amt_match.group(1).replace(",", ""))
                except ValueError:
                    extra_monthly = 0.0

        return {
            "category_reductions": reductions,
            "extra_monthly_commitment": extra_monthly,
        }

    def execute(
        self,
        user_id: int,
        query: str,
        transactions: List[Dict[str, Any]],
        goals: List[Dict[str, Any]],
        explicit_reductions: Dict[str, float] = None,
        extra_monthly_commitment: float = 0.0,
    ) -> Dict[str, Any]:
        # Use latest available month with data, or current month
        months = sorted({str(t.get("date", ""))[:7] for t in transactions if t.get("date")})
        target_month = months[-1] if months else datetime.now().strftime("%Y-%m")
        summary = FinancialEngine.compute_month_summary(transactions, target_month)

        if explicit_reductions is None and extra_monthly_commitment == 0.0:
            parsed = self.parse_scenario_from_query(query)
            reductions = parsed["category_reductions"]
            extra_monthly_commitment = parsed["extra_monthly_commitment"]
        else:
            reductions = explicit_reductions or {}

        # If a percentage cut was requested on a category with 0 spend in target_month, fall back to top spending category
        if reductions and all(summary["category_breakdown"].get(c, 0.0) <= 0 for c in reductions):
            top_cat = summary["top_spending_category"]
            if top_cat and top_cat != "None":
                pct_val = next(iter(reductions.values()))
                reductions = {top_cat: pct_val}

        sim = FinancialEngine.what_if_analysis(
            current_income=summary["total_income"],
            current_expense=summary["total_expense"],
            category_reductions=reductions,
            category_totals=summary["category_breakdown"],
            extra_monthly_commitment=extra_monthly_commitment,
            goals=goals,
        )

        return {
            "agent": self.name,
            "status": "SUCCESS",
            "reference_month": target_month,
            "scenario_inputs": {
                "category_reductions": reductions,
                "extra_monthly_commitment": extra_monthly_commitment,
            },
            "simulation": sim,
            "verified_by_python": True,
        }


whatif_agent = WhatIfAgent()
