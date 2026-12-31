"""
Recurring Payment Specialist Agent (Table 6.1 / Section 6.2.3)
Finds repeating payments and subscriptions (>= 3 occurrences, ±10% median, weekly/monthly/yearly)
and updates the shared knowledge base.
"""

from typing import List, Dict, Any
from services.finance_engine import FinancialEngine


class RecurringPaymentAgent:
    def __init__(self):
        self.name = "Recurring Payment Agent"
        self.role = "Detects repeating subscriptions and bills (weekly, monthly, yearly)"

    def execute(self, user_id: int, query: str, transactions: List[Dict[str, Any]]) -> Dict[str, Any]:
        recurring = FinancialEngine.detect_recurring_transactions(transactions)
        monthly_total = 0.0
        for r in recurring:
            freq = r["frequency"].lower()
            if freq == "weekly":
                monthly_total += r["average_amount"] * (52.0 / 12.0)
            elif freq == "yearly":
                monthly_total += r["average_amount"] / 12.0
            else:
                monthly_total += r["average_amount"]

        return {
            "agent": self.name,
            "status": "SUCCESS",
            "recurring_count": len(recurring),
            "monthly_committed_total": round(monthly_total, 2),
            "annual_committed_total": round(sum(r["annual_cost"] for r in recurring), 2),
            "recurring_payments": recurring,
            "verified_by_python": True,
        }


recurring_agent = RecurringPaymentAgent()
