"""
Deterministic Python Financial Calculation Engine
Executes ALL financial arithmetic in Python code (zero LLM math — NFR1):
  - Core savings, balance, budget remaining & safe daily allowance
  - Recurring Payment Detection (Table 8.2: >= 3 occurrences, ±10% of median, weekly/monthly/yearly)
  - Zero-Based Monthly Budget Builder (Sec. 6.2.4 / Table 8.2: 3-month category median, income == commitments + allocations + goal savings)
  - Savings Goal Required Monthly Saving (Eq. 6.2: (G - S) / m)
  - Deterministic What-If Simulator on a data copy (Sec. 6.2.6 / Fig. 7.6)
"""

from datetime import datetime, date, timedelta
from collections import defaultdict
import math
import re
from statistics import median
from typing import List, Dict, Any, Optional, Tuple


def _norm_merchant_for_recurring(desc: str) -> str:
    s = (desc or "").lower()
    s = re.sub(r"^(?:paid to|payment to|received from|autopay)\s*", "", s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    tokens = [t for t in s.split() if len(t) > 1]
    return " ".join(tokens[:3]) if tokens else s.strip()


class FinancialEngine:
    @staticmethod
    def calculate_savings(income: float, expenses: float) -> float:
        return round(float(income) - float(expenses), 2)

    @staticmethod
    def budget_remaining(budget_limit: float, spent: float) -> float:
        return round(float(budget_limit) - float(spent), 2)

    @staticmethod
    def budget_utilization_pct(budget_limit: float, spent: float) -> float:
        if budget_limit <= 0:
            return 100.0 if spent > 0 else 0.0
        return round((spent / budget_limit) * 100.0, 1)

    @staticmethod
    def savings_rate(income: float, savings: float) -> float:
        if income <= 0:
            return 0.0
        return round(max(0.0, (savings / income) * 100.0), 2)

    @staticmethod
    def calculate_required_savings(target: float, current: float, months: int) -> float:
        """Equation (6.2): Required monthly saving = (G - S) / m"""
        if months <= 0:
            raise ValueError("Months must be a positive integer greater than 0")
        remaining = max(0.0, float(target) - float(current))
        return round(remaining / months, 2)

    @staticmethod
    def days_remaining_in_month(target_date: Optional[date] = None) -> int:
        d = target_date or date.today()
        next_month = date(d.year + 1, 1, 1) if d.month == 12 else date(d.year, d.month + 1, 1)
        last_day = (next_month - date.resolution).day
        return max(1, last_day - d.day + 1)

    @staticmethod
    def safe_daily_spending_allowance(remaining_budget: float, days_left: int) -> float:
        if days_left <= 0 or remaining_budget <= 0:
            return 0.0
        return round(remaining_budget / days_left, 2)

    @staticmethod
    def validate_transaction_data(data: Dict[str, Any]) -> Tuple[bool, Optional[str]]:
        amount = data.get("amount")
        if amount is None or not isinstance(amount, (int, float)):
            return False, "Amount must be a numeric value."
        if amount <= 0:
            return False, "Amount must be strictly greater than zero."
        if amount > 10_000_000:
            return False, "Amount exceeds single transaction threshold limit (₹10,000,000)."

        tx_type = str(data.get("type", "")).lower()
        if tx_type not in ["income", "expense"]:
            return False, "Transaction type must be 'income' or 'expense'."

        tx_date = data.get("date")
        if not tx_date:
            return False, "Date is required."
        try:
            datetime.strptime(str(tx_date)[:10], "%Y-%m-%d")
        except ValueError:
            return False, "Invalid date format. Expected YYYY-MM-DD."

        desc = str(data.get("description", "")).strip()
        if not desc:
            return False, "Description cannot be empty."

        return True, None

    @staticmethod
    def compute_month_summary(transactions: List[Dict[str, Any]], month_str: str) -> Dict[str, Any]:
        filtered = [t for t in transactions if str(t.get("date", "")).startswith(month_str)]

        total_income = sum(float(t["amount"]) for t in filtered if t.get("type") == "income")
        total_expense = sum(float(t["amount"]) for t in filtered if t.get("type") == "expense")
        net_savings = FinancialEngine.calculate_savings(total_income, total_expense)
        rate = FinancialEngine.savings_rate(total_income, net_savings)

        category_breakdown: Dict[str, float] = {}
        for t in filtered:
            if t.get("type") == "expense":
                cat = t.get("category", "Miscellaneous")
                category_breakdown[cat] = round(category_breakdown.get(cat, 0.0) + float(t["amount"]), 2)

        sorted_categories = sorted(category_breakdown.items(), key=lambda x: x[1], reverse=True)

        return {
            "month": month_str,
            "total_income": round(total_income, 2),
            "total_expense": round(total_expense, 2),
            "net_savings": round(net_savings, 2),
            "savings_rate_pct": rate,
            "transaction_count": len(filtered),
            "category_breakdown": dict(sorted_categories),
            "top_spending_category": sorted_categories[0][0] if sorted_categories else "None",
            "top_spending_amount": sorted_categories[0][1] if sorted_categories else 0.0,
        }

    @staticmethod
    def detect_recurring_transactions(transactions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Table 8.2 Recurring-Payment Detection Rule:
          - Group expenses by normalised merchant
          - At least 3 occurrences (or explicitly user-flagged is_recurring == 1 with >= 2)
          - Amounts within ±10% of the median
          - Regular interval: weekly (~5–9 days), monthly (~25–35 days), or yearly (~350–380 days)
        """
        grouped: Dict[str, List[Dict[str, Any]]] = defaultdict(list)

        for t in transactions:
            if t.get("type") != "expense":
                continue
            key = _norm_merchant_for_recurring(t.get("merchant") or t.get("description") or "")
            if not key:
                continue
            grouped[key].append(t)

        recurring = []
        for key, txs in grouped.items():
            # Parse & sort chronologically
            parsed = []
            for t in txs:
                try:
                    d = datetime.strptime(str(t["date"])[:10], "%Y-%m-%d").date()
                    parsed.append((d, t))
                except Exception:
                    continue
            parsed.sort(key=lambda x: x[0])

            flagged = any(int(t.get("is_recurring") or 0) == 1 for _, t in parsed)
            if len(parsed) < 3 and not (flagged and len(parsed) >= 2):
                continue

            amounts = [float(t["amount"]) for _, t in parsed]
            med_amt = float(median(amounts))
            if med_amt <= 0:
                continue

            # Rule: every occurrence within ±10% of the median (unless explicitly user-flagged)
            within_10pct = all(abs(a - med_amt) <= (0.10 * med_amt + 0.01) for a in amounts)
            if not within_10pct and not flagged:
                continue

            # Compute inter-payment day gaps
            gaps = [(parsed[i][0] - parsed[i - 1][0]).days for i in range(1, len(parsed))]
            positive_gaps = [g for g in gaps if g > 0]
            if not positive_gaps:
                continue

            med_gap = float(median(positive_gaps))

            frequency = None
            period_days = None
            annual_multiplier = 12.0

            if 5 <= med_gap <= 9 and all(4 <= g <= 11 for g in positive_gaps):
                frequency = "Weekly"
                period_days = int(round(med_gap))
                annual_multiplier = 52.0
            elif 25 <= med_gap <= 35 and all(22 <= g <= 38 for g in positive_gaps):
                frequency = "Monthly"
                period_days = int(round(med_gap))
                annual_multiplier = 12.0
            elif 350 <= med_gap <= 380 and all(340 <= g <= 390 for g in positive_gaps):
                frequency = "Yearly"
                period_days = int(round(med_gap))
                annual_multiplier = 1.0
            elif flagged:
                frequency = "Monthly"
                period_days = 30
                annual_multiplier = 12.0
            else:
                continue

            last_date, sample = parsed[-1]
            avg_amount = round(sum(amounts) / len(amounts), 2)
            next_due = (last_date + timedelta(days=period_days)).strftime("%Y-%m-%d")

            recurring.append({
                "name": sample.get("merchant") or sample.get("description"),
                "merchant": sample.get("merchant") or sample.get("description"),
                "category": sample.get("category") or "Bills & Utilities",
                "average_amount": avg_amount,
                "median_amount": round(med_amt, 2),
                "frequency": frequency,
                "period_days": period_days,
                "last_billed": last_date.strftime("%Y-%m-%d"),
                "next_due": next_due,
                "occurrences": len(parsed),
                "annual_cost": round(avg_amount * annual_multiplier, 2),
                "status": "active",
                "reason": (
                    f"Detected {len(parsed)} {frequency.lower()} payments (~every {period_days} days) "
                    f"within ±10% of ₹{med_amt:,.2f}. Next expected around {next_due}."
                ),
            })

        return sorted(recurring, key=lambda x: x["annual_cost"], reverse=True)

    @staticmethod
    def build_zero_based_budget(
        transactions: List[Dict[str, Any]],
        savings_goals: List[Dict[str, Any]],
        monthly_income_override: Optional[float] = None,
        target_month: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Section 6.2.4 & Table 8.2 Zero-Based Monthly Budget Algorithm:
          - Start each category from the median of the last 3 months of spending
          - Account for detected recurring commitments & required monthly savings goals (G - S)/m
          - Balance so total_income == commitments + category_allocations + goal_savings
            (every unit of income is assigned a job).
        """
        month = target_month or datetime.now().strftime("%Y-%m")

        # Group expenses & income by YYYY-MM
        month_income: Dict[str, float] = defaultdict(float)
        month_cat_spend: Dict[str, Dict[str, float]] = defaultdict(lambda: defaultdict(float))
        for t in transactions:
            m = str(t.get("date") or "")[:7]
            if not re.match(r"^\d{4}-\d{2}$", m):
                continue
            amt = float(t.get("amount") or 0.0)
            if t.get("type") == "income":
                month_income[m] += amt
            elif t.get("type") == "expense":
                cat = t.get("category") or "Miscellaneous"
                month_cat_spend[m][cat] += amt

        recent_months = sorted(set(list(month_income.keys()) + list(month_cat_spend.keys())))[-3:]

        if monthly_income_override is not None and monthly_income_override > 0:
            total_income = round(float(monthly_income_override), 2)
        elif recent_months and any(month_income[m] > 0 for m in recent_months):
            inc_vals = [month_income[m] for m in recent_months if month_income[m] > 0]
            total_income = round(float(median(inc_vals)), 2)
        else:
            total_income = 0.0

        # 1. Fixed recurring commitments (monthly equivalent)
        recurring = FinancialEngine.detect_recurring_transactions(transactions)
        commitments_by_cat: Dict[str, float] = defaultdict(float)
        for r in recurring:
            freq = r["frequency"].lower()
            monthly_eq = (
                r["average_amount"] * (52.0 / 12.0) if freq == "weekly"
                else r["average_amount"] / 12.0 if freq == "yearly"
                else r["average_amount"]
            )
            commitments_by_cat[r["category"]] += monthly_eq
        commitments_total = round(sum(commitments_by_cat.values()), 2)

        # 2. Required monthly savings for active goals using Eq. (6.2): (G - S) / m
        goal_savings_total = 0.0
        goal_breakdown = []
        now = datetime.now()
        for g in savings_goals:
            target = float(g.get("target_amount") or 0.0)
            saved = float(g.get("current_amount") or 0.0)
            try:
                dl = datetime.strptime(str(g.get("deadline"))[:10], "%Y-%m-%d")
                months_left = max(1, (dl.year - now.year) * 12 + (dl.month - now.month))
            except Exception:
                months_left = 6
            req = FinancialEngine.calculate_required_savings(target, saved, months_left)
            goal_savings_total += req
            goal_breakdown.append({
                "title": g.get("title", "Savings Goal"),
                "required_monthly": req,
                "months_left": months_left,
            })
        goal_savings_total = round(goal_savings_total, 2)

        # 3. 3-month median per category
        all_cats = sorted({c for m in recent_months for c in month_cat_spend[m].keys()})
        median_by_cat: Dict[str, float] = {}
        for c in all_cats:
            vals = [month_cat_spend[m].get(c, 0.0) for m in recent_months]
            med = round(float(median(vals)), 2) if vals else 0.0
            if med > 0:
                median_by_cat[c] = med

        # Ensure recurring commitment floor for each category
        raw_allocations: Dict[str, float] = {}
        for c in set(list(median_by_cat.keys()) + list(commitments_by_cat.keys())):
            raw_allocations[c] = round(max(median_by_cat.get(c, 0.0), commitments_by_cat.get(c, 0.0)), 2)

        # 4. Zero-based balancing: income == commitments + discretionary allocations + goal savings
        lines = []
        unassigned = 0.0
        scaling_applied = False

        if total_income > 0:
            raw_cat_sum = sum(raw_allocations.values())
            remaining_for_cats = max(0.0, total_income - goal_savings_total)

            if raw_cat_sum > remaining_for_cats and raw_cat_sum > 0:
                # Scale discretionary excess above commitments so total balances exactly to income
                scaling_applied = True
                discretionary_pool = max(0.0, remaining_for_cats - commitments_total)
                raw_discretionary = {
                    c: max(0.0, raw_allocations[c] - commitments_by_cat.get(c, 0.0))
                    for c in raw_allocations
                }
                raw_disc_sum = sum(raw_discretionary.values())

                balanced_allocs = {}
                for c in raw_allocations:
                    fixed_part = commitments_by_cat.get(c, 0.0)
                    disc_part = (
                        (raw_discretionary[c] / raw_disc_sum) * discretionary_pool
                        if raw_disc_sum > 0
                        else 0.0
                    )
                    balanced_allocs[c] = round(fixed_part + disc_part, 2)
            else:
                balanced_allocs = dict(raw_allocations)

            allocated_cats_sum = round(sum(balanced_allocs.values()), 2)
            surplus_to_savings = round(max(0.0, total_income - allocated_cats_sum - goal_savings_total), 2)

            # Build itemized budget lines
            curr_spent = month_cat_spend.get(month, {})
            for c, planned in sorted(balanced_allocs.items(), key=lambda x: x[1], reverse=True):
                if planned <= 0:
                    continue
                med_val = median_by_cat.get(c, 0.0)
                fixed_val = round(commitments_by_cat.get(c, 0.0), 2)
                lines.append({
                    "category": c,
                    "planned_amount": round(planned, 2),
                    "actual_amount": round(curr_spent.get(c, 0.0), 2),
                    "three_month_median": med_val,
                    "recurring_commitment": fixed_val,
                    "rationale": (
                        f"3-month median ₹{med_val:,.0f}"
                        + (f" (includes ₹{fixed_val:,.0f} recurring)" if fixed_val > 0 else "")
                        + (" · scaled to balance income" if scaling_applied else "")
                    ),
                })

            total_goal_and_buffer = round(goal_savings_total + surplus_to_savings, 2)
            if total_goal_and_buffer > 0:
                lines.append({
                    "category": "Savings",
                    "planned_amount": total_goal_and_buffer,
                    "actual_amount": round(curr_spent.get("Savings", 0.0), 2),
                    "three_month_median": median_by_cat.get("Savings", 0.0),
                    "recurring_commitment": 0.0,
                    "rationale": (
                        f"₹{goal_savings_total:,.0f} required for active savings goals + "
                        f"₹{surplus_to_savings:,.0f} unallocated income buffer (zero-based balance)."
                    ),
                })

            allocations_total = round(sum(l["planned_amount"] for l in lines if l["category"] != "Savings"), 2)
            unassigned = round(total_income - (allocations_total + total_goal_and_buffer), 2)
        else:
            # No income recorded yet — still propose median-based limits transparently
            curr_spent = month_cat_spend.get(month, {})
            for c, planned in sorted(raw_allocations.items(), key=lambda x: x[1], reverse=True):
                lines.append({
                    "category": c,
                    "planned_amount": round(planned, 2),
                    "actual_amount": round(curr_spent.get(c, 0.0), 2),
                    "three_month_median": median_by_cat.get(c, 0.0),
                    "recurring_commitment": round(commitments_by_cat.get(c, 0.0), 2),
                    "rationale": f"Based on 3-month median spending of ₹{median_by_cat.get(c, 0.0):,.0f}. Add income to balance zero-based plan.",
                })
            allocations_total = round(sum(l["planned_amount"] for l in lines), 2)
            total_goal_and_buffer = goal_savings_total

        return {
            "month": month,
            "months_used_for_median": recent_months,
            "total_income": total_income,
            "commitments_total": commitments_total,
            "allocations_total": allocations_total,
            "goal_savings_total": total_goal_and_buffer if total_income > 0 else goal_savings_total,
            "unassigned_balance": unassigned,
            "is_zero_based_balanced": total_income > 0 and abs(unassigned) <= 1.0,
            "scaling_applied": scaling_applied,
            "goal_breakdown": goal_breakdown,
            "lines": lines,
        }

    @staticmethod
    def what_if_analysis(
        current_income: float,
        current_expense: float,
        category_reductions: Dict[str, float],
        category_totals: Dict[str, float],
        extra_monthly_commitment: float = 0.0,
        goals: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Section 6.2.6 & Figure 7.6 Deterministic What-If Simulator:
        Applies category cuts or a new monthly payment to a copy of the user's data
        and recomputes budget surplus, savings rate, and goal completion timelines in code.
        """
        total_saved_monthly = 0.0
        breakdown = []

        for cat, reduction_pct in (category_reductions or {}).items():
            spent = float(category_totals.get(cat, 0.0))
            if spent > 0 and reduction_pct > 0:
                saved = spent * (float(reduction_pct) / 100.0)
                new_spent = spent - saved
                total_saved_monthly += saved
                breakdown.append({
                    "category": cat,
                    "original_spent": round(spent, 2),
                    "reduction_pct": round(float(reduction_pct), 1),
                    "monthly_saved": round(saved, 2),
                    "new_spent": round(new_spent, 2),
                })

        extra = max(0.0, float(extra_monthly_commitment or 0.0))
        new_total_expense = max(0.0, current_expense - total_saved_monthly + extra)
        current_savings = current_income - current_expense
        new_savings = current_income - new_total_expense

        current_rate = FinancialEngine.savings_rate(current_income, current_savings)
        new_rate = FinancialEngine.savings_rate(current_income, new_savings)

        # Recompute goal completion months before vs after scenario (Figure 7.6 Step 8)
        goal_impacts = []
        for g in (goals or []):
            remaining = max(0.0, float(g.get("target_amount") or 0.0) - float(g.get("current_amount") or 0.0))
            months_before = math.ceil(remaining / current_savings) if current_savings > 0 else None
            months_after = math.ceil(remaining / new_savings) if new_savings > 0 else None
            months_saved = (
                (months_before - months_after)
                if (months_before is not None and months_after is not None)
                else None
            )
            goal_impacts.append({
                "title": g.get("title", "Savings Goal"),
                "remaining_amount": round(remaining, 2),
                "months_before": months_before,
                "months_after": months_after,
                "months_saved": months_saved,
            })

        return {
            "current_income": round(current_income, 2),
            "current_expense": round(current_expense, 2),
            "new_expense": round(new_total_expense, 2),
            "current_monthly_savings": round(current_savings, 2),
            "new_monthly_savings": round(new_savings, 2),
            "extra_monthly_commitment": round(extra, 2),
            "affordable": new_savings >= 0,
            "monthly_additional_savings": round(total_saved_monthly - extra, 2),
            "annual_additional_savings": round((total_saved_monthly - extra) * 12, 2),
            "current_savings_rate_pct": current_rate,
            "projected_savings_rate_pct": new_rate,
            "rate_increase_pct": round(new_rate - current_rate, 2),
            "category_breakdown": breakdown,
            "goal_impacts": goal_impacts,
        }
