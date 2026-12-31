"""
Orchestrator / Supervisor Agent (Table 6.1 / Section 7.2.2 / Figure 6.1 & 7.6)
Coordinates all specialised agents through the shared SQLite knowledge base:
  - Ingestion & Categorisation (`transaction_agent`)
  - Anomaly & Duplicate Detection (`anomaly_agent`)
  - Recurring Payment Identification (`recurring_agent`)
  - Budget Planner (`budget_agent`)
  - Goal Tracker (`savings_agent`)
  - What-If Simulator (`whatif_agent`)
  - Recommendation (`recommendation_agent`)
  - Report Generator (`report_agent`)
  - Explainer & Guardrails (`explainer_agent` + `guardrails`)
"""

import time
from datetime import datetime
from typing import List, Dict, Any, Optional

from agents.transaction_agent import transaction_agent
from agents.budget_agent import budget_agent
from agents.prediction_agent import prediction_agent
from agents.anomaly_agent import anomaly_agent
from agents.recurring_agent import recurring_agent
from agents.savings_agent import savings_agent
from agents.whatif_agent import whatif_agent
from agents.recommendation_agent import recommendation_agent
from agents.explainer_agent import explainer_agent
from services.finance_engine import FinancialEngine
from services.guardrails import check_scope, log_guardrail_event
from rag.knowledge_base import rag_engine
from database import get_db_connection


class SupervisorAgent:
    def __init__(self):
        self.name = "Orchestrator Agent"

    def classify_intent(self, query: str) -> List[str]:
        q = (query or "").lower()
        selected = []

        if any(w in q for w in ["what if", "what-if", "cut ", "reduce ", "afford", "monthly payment", "simulate", "scenario"]):
            selected.append("what_if")

        if any(w in q for w in ["recurring", "subscription", "subscriptions", "repeating", "autopay", "netflix", "spotify"]):
            selected.append("recurring")

        if any(w in q for w in ["save", "saving", "goal", "target", "deadline", "on track"]):
            selected.append("savings")

        if any(w in q for w in ["budget", "limit", "overspend", "remaining", "allowance", "zero-based", "zero based"]):
            selected.append("budget")

        if any(w in q for w in ["predict", "forecast", "next month", "future", "trend"]):
            selected.append("prediction")

        if any(w in q for w in ["anomaly", "anomalies", "unusual", "suspicious", "duplicate", "spike", "outlier", "z-score"]):
            selected.append("anomaly")

        if any(w in q for w in ["why", "recommend", "advice", "tip", "increase", "increasing", "improve"]):
            selected.append("recommendation")

        if any(w in q for w in ["where", "how much", "spend", "spent", "swiggy", "zomato", "uber", "shopping", "food", "transaction"]):
            selected.append("transaction")

        if not selected:
            selected = ["transaction", "budget"]

        return list(dict.fromkeys(selected))

    def process_query(
        self,
        query: str,
        user_id: int,
        transactions: List[Dict[str, Any]],
        budgets: List[Dict[str, Any]],
        goals: List[Dict[str, Any]],
        use_llm_wording: bool = True,
        mock_llm_draft: Optional[str] = None,
    ) -> Dict[str, Any]:
        started = time.perf_counter()

        # 1. Scope Guardrail (NFR1 / Sec. 4.3 / Sec. 7.2.4)
        in_scope, refusal = check_scope(query)
        if not in_scope:
            elapsed_ms = (time.perf_counter() - started) * 1000.0
            try:
                conn = get_db_connection()
                log_guardrail_event(conn, user_id, query, True, 0, [], "out_of_scope_blocked", elapsed_ms)
                conn.close()
            except Exception:
                pass
            return {
                "query": query,
                "supervisor_intent": ["out_of_scope"],
                "collaborating_agents": [self.name, "Guardrails Module"],
                "response": refusal,
                "mathematical_proof": {"scope_check": "Declined (out of scope)"},
                "trust_metrics": {
                    "confidence_score": 1.0,
                    "verification_badge": "Guardrail Enforced (Out-of-Scope Declined)",
                    "guardrail_passed": True,
                    "action_taken": "out_of_scope_blocked",
                    "latency_ms": round(elapsed_ms, 2),
                },
                "specialist_data": {},
            }

        intents = self.classify_intent(query)
        specialist_results: Dict[str, Any] = {}
        agents_invoked: List[str] = [self.name]

        months = sorted({str(t.get("date", ""))[:7] for t in transactions if t.get("date")})
        ref_month = months[-1] if months else datetime.now().strftime("%Y-%m")
        month_summary = FinancialEngine.compute_month_summary(transactions, ref_month)

        if not transactions:
            elapsed_ms = (time.perf_counter() - started) * 1000.0
            return {
                "query": query,
                "supervisor_intent": intents,
                "collaborating_agents": [self.name, explainer_agent.name],
                "response": (
                    "You have no recorded transactions yet. Upload a CSV/PDF statement or add a transaction "
                    "so FinAgent's specialist agents can compute your budgets, anomalies, recurring bills, "
                    "savings goals, and what-if projections."
                ),
                "mathematical_proof": {"recorded_transactions": 0, "current_balance": "₹0.00"},
                "trust_metrics": {
                    "confidence_score": 1.0,
                    "verification_badge": "100% Deterministic Verified",
                    "guardrail_passed": True,
                    "action_taken": "passed_deterministic",
                    "latency_ms": round(elapsed_ms, 2),
                },
                "specialist_data": {},
            }

        # 2. Dispatch to Specialist Agents
        if "what_if" in intents:
            specialist_results["what_if"] = whatif_agent.execute(user_id, query, transactions, goals)
            agents_invoked.append(whatif_agent.name)

        if "recurring" in intents:
            specialist_results["recurring"] = recurring_agent.execute(user_id, query, transactions)
            agents_invoked.append(recurring_agent.name)

        if "transaction" in intents:
            specialist_results["transaction"] = transaction_agent.execute(user_id, query, transactions)
            agents_invoked.append("Ingestion & Categorisation Agent")

        if "budget" in intents:
            specialist_results["budget"] = budget_agent.execute(user_id, query, transactions, budgets)
            agents_invoked.append("Budget Planner Agent")

        if "prediction" in intents or "savings" in intents:
            specialist_results["prediction"] = prediction_agent.execute(user_id, query, transactions)
            agents_invoked.append("Prediction Agent")

        if "anomaly" in intents:
            specialist_results["anomaly"] = anomaly_agent.execute(user_id, query, transactions)
            agents_invoked.append("Anomaly Detection Agent")

        if "savings" in intents:
            specialist_results["savings"] = savings_agent.execute(user_id, query, transactions, goals)
            agents_invoked.append("Goal Tracker Agent")

        if "recommendation" in intents:
            specialist_results["recommendation"] = recommendation_agent.execute(user_id, query, transactions, budgets)
            agents_invoked.append("Recommendation Agent")

        # 3. Deterministic template + mathematical proof (used as ground truth & guardrail fallback)
        template_text, math_proof = self._build_deterministic_answer(query, intents, specialist_results, month_summary)

        computed_facts = {
            "reference_month": ref_month,
            "month_summary": month_summary,
            "mathematical_proof": math_proof,
            "specialist_results": specialist_results,
        }

        # 4. Explainer Agent + Numeric Guardrail Verification (Figure 6.1 Stage 5 & Figure 7.6 Steps 10–14)
        agents_invoked.append(explainer_agent.name)
        verified_text, guardrail_report = explainer_agent.explain_and_verify(
            query=query,
            computed_facts=computed_facts,
            deterministic_template=template_text,
            use_llm=use_llm_wording,
            mock_llm_draft=mock_llm_draft,
        )

        rag_context = rag_engine.retrieve(query, top_k=1)
        rag_doc = rag_context[0] if rag_context else None

        elapsed_ms = (time.perf_counter() - started) * 1000.0

        # 5. Persist Guardrail Verification Log (Table 4.3)
        try:
            conn = get_db_connection()
            log_guardrail_event(
                conn=conn,
                user_id=user_id,
                query=query,
                passed=guardrail_report["passed"],
                checked_numbers=guardrail_report["checked_numbers"],
                mismatched_numbers=guardrail_report.get("blocked_hallucinated_numbers") or guardrail_report.get("mismatched_numbers", []),
                action_taken=guardrail_report["action_taken"],
                latency_ms=elapsed_ms,
            )
            conn.close()
        except Exception:
            pass

        return {
            "query": query,
            "supervisor_intent": intents,
            "collaborating_agents": agents_invoked,
            "response": verified_text,
            "mathematical_proof": math_proof,
            "rag_reference": {
                "title": rag_doc["title"],
                "category": rag_doc["category"],
                "principle": rag_doc["content"],
            } if rag_doc else None,
            "trust_metrics": {
                "confidence_score": 1.0,
                "verification_badge": "100% Numeric Guardrail Verified",
                "guardrail_passed": guardrail_report["passed"],
                "checked_numbers": guardrail_report["checked_numbers"],
                "action_taken": guardrail_report["action_taken"],
                "blocked_hallucinated_numbers": guardrail_report.get("blocked_hallucinated_numbers", []),
                "latency_ms": round(elapsed_ms, 2),
            },
            "specialist_data": specialist_results,
        }

    def _build_deterministic_answer(
        self,
        query: str,
        intents: List[str],
        results: Dict[str, Any],
        summary: Dict[str, Any],
    ):
        q = (query or "").lower()
        parts: List[str] = []
        math_proof: Dict[str, Any] = {}

        if "what_if" in intents and "what_if" in results:
            sim = results["what_if"]["simulation"]
            math_proof = {
                "current_expense": f"₹{sim['current_expense']:,.2f}",
                "new_expense": f"₹{sim['new_expense']:,.2f}",
                "monthly_savings_change": f"₹{sim['monthly_additional_savings']:,.2f}",
                "annual_savings_change": f"₹{sim['annual_additional_savings']:,.2f}",
                "new_savings_rate": f"{sim['projected_savings_rate_pct']}%",
            }
            if sim["extra_monthly_commitment"] > 0:
                verdict = "affordable" if sim["affordable"] else "not affordable without cutting other categories"
                parts.append(
                    f"Adding a ₹{sim['extra_monthly_commitment']:,.2f}/month payment raises monthly expenses from "
                    f"₹{sim['current_expense']:,.2f} to ₹{sim['new_expense']:,.2f}, leaving a projected monthly surplus of "
                    f"₹{sim['new_monthly_savings']:,.2f} ({sim['projected_savings_rate_pct']}% savings rate). This is {verdict}."
                )
            elif sim["category_breakdown"]:
                b = sim["category_breakdown"][0]
                parts.append(
                    f"Cutting {b['category']} by {b['reduction_pct']}% (from ₹{b['original_spent']:,.2f} to ₹{b['new_spent']:,.2f}) "
                    f"saves ₹{sim['monthly_additional_savings']:,.2f}/month (₹{sim['annual_additional_savings']:,.2f}/year) "
                    f"and lifts your savings rate from {sim['current_savings_rate_pct']}% to {sim['projected_savings_rate_pct']}%."
                )
                if sim["goal_impacts"]:
                    g0 = sim["goal_impacts"][0]
                    if g0["months_before"] and g0["months_after"]:
                        parts.append(
                            f"For goal '{g0['title']}', estimated time drops from {g0['months_before']} months to {g0['months_after']} months."
                        )

        elif "recurring" in intents and "recurring" in results:
            r_data = results["recurring"]
            math_proof = {
                "recurring_count": r_data["recurring_count"],
                "monthly_committed": f"₹{r_data['monthly_committed_total']:,.2f}",
                "annual_committed": f"₹{r_data['annual_committed_total']:,.2f}",
            }
            if r_data["recurring_count"] > 0:
                top_r = r_data["recurring_payments"][0]
                parts.append(
                    f"FinAgent detected {r_data['recurring_count']} recurring payment(s) totaling "
                    f"₹{r_data['monthly_committed_total']:,.2f}/month (₹{r_data['annual_committed_total']:,.2f}/year). "
                    f"Largest: {top_r['merchant']} at ₹{top_r['average_amount']:,.2f} ({top_r['frequency']}, next due {top_r['next_due']})."
                )
            else:
                parts.append(
                    "No recurring payments detected yet (rule requires at least 3 occurrences within ±10% of median at weekly, monthly, or yearly intervals)."
                )

        elif "anomaly" in intents and "anomaly" in results:
            a_data = results["anomaly"]
            if a_data["anomalies_detected"] > 0:
                top_a = a_data["flagged_transactions"][0]
                math_proof = {
                    "anomalies_detected": a_data["anomalies_detected"],
                    "flagged_amount": f"₹{top_a['amount']:,.2f}",
                    "reason_type": top_a.get("reason_type", "outlier"),
                    "z_score": top_a.get("z_score"),
                }
                parts.append(
                    f"FinAgent flagged {a_data['anomalies_detected']} unusual or duplicate transaction(s). "
                    f"Top alert: {top_a['description']} on {top_a['date']} for ₹{top_a['amount']:,.2f}. {top_a['reason']}"
                )
            else:
                math_proof = {"anomalies_detected": 0}
                parts.append("No statistical anomalies (|z| > 3) or 2-day duplicate charges were detected in your ledger.")

        elif "savings" in intents and "savings" in results:
            s_data = results["savings"]
            feas = s_data.get("feasibility_assessment")
            if feas:
                math_proof = {
                    "monthly_income": f"₹{s_data['average_monthly_income']:,.2f}",
                    "predicted_expenses": f"₹{s_data['predicted_monthly_expense']:,.2f}",
                    "projected_surplus": f"₹{s_data['potential_monthly_savings']:,.2f}",
                    "target_amount": f"₹{feas['target_amount']:,.2f}",
                }
                parts.append(
                    f"With average monthly income of ₹{s_data['average_monthly_income']:,.2f} and projected expenses of "
                    f"₹{s_data['predicted_monthly_expense']:,.2f}, your estimated monthly surplus is ₹{s_data['potential_monthly_savings']:,.2f}. "
                    f"{feas['recommendation']}"
                )
            elif s_data.get("goals_analysis"):
                g0 = s_data["goals_analysis"][0]
                math_proof = {
                    "goal_target": f"₹{g0['target']:,.2f}",
                    "saved_so_far": f"₹{g0['current']:,.2f}",
                    "months_remaining": g0["months_left"],
                    "required_monthly_saving": f"₹{g0['required_monthly_savings']:,.2f}",
                    "status": g0["status"],
                }
                parts.append(
                    f"For '{g0['title']}' (target ₹{g0['target']:,.2f}, saved ₹{g0['current']:,.2f}, {g0['months_left']} months left), "
                    f"the required monthly saving is (G − S)/m = ₹{g0['required_monthly_savings']:,.2f}/month. "
                    f"Your projected monthly surplus is ₹{s_data['potential_monthly_savings']:,.2f} ({g0['status']})."
                )

        elif "where" in q or "most" in q:
            top_cat = summary["top_spending_category"]
            top_amt = summary["top_spending_amount"]
            share = round((top_amt / summary["total_expense"] * 100), 1) if summary["total_expense"] > 0 else 0.0
            math_proof = {
                "top_category": top_cat,
                "amount_spent": f"₹{top_amt:,.2f}",
                "total_monthly_expense": f"₹{summary['total_expense']:,.2f}",
                "share_pct": f"{share}%",
            }
            parts.append(
                f"Your highest spending category is {top_cat} at ₹{top_amt:,.2f}, representing {share}% of your total "
                f"expenses (₹{summary['total_expense']:,.2f}) for {summary['month']}."
            )

        elif "transaction" in intents and "transaction" in results:
            t_res = results["transaction"]
            math_proof = {
                "category": t_res["matched_category"],
                "records_matched": t_res["transaction_count"],
                "total_sum": f"₹{t_res['total_spent']:,.2f}",
            }
            parts.append(
                f"You spent ₹{t_res['total_spent']:,.2f} across {t_res['transaction_count']} transaction(s) matching {t_res['matched_category']}."
            )

        elif "recommendation" in intents and "recommendation" in results:
            recs = results["recommendation"].get("recommendations", [])
            if recs:
                top_r = recs[0]
                math_proof = {
                    "top_recommendation": top_r["title"],
                    "potential_monthly_savings": f"₹{top_r['potential_monthly_savings']:,.2f}",
                }
                parts.append(f"{top_r['title']}: {top_r['reason']} {top_r['suggested_action']}")
            else:
                math_proof = {"total_expense": f"₹{summary['total_expense']:,.2f}"}
                parts.append(f"Your spending of ₹{summary['total_expense']:,.2f} is currently well balanced with no urgent alerts.")

        elif "budget" in intents and "budget" in results:
            b = results["budget"]
            math_proof = {
                "total_budget": f"₹{b['total_budget']:,.2f}",
                "total_spent": f"₹{b['total_spent']:,.2f}",
                "remaining_budget": f"₹{b['total_remaining']:,.2f}",
                "safe_daily_allowance": f"₹{b['safe_daily_allowance']:,.2f}",
            }
            parts.append(
                f"Your monthly budget is ₹{b['total_budget']:,.2f}. You have spent ₹{b['total_spent']:,.2f} ({b['overall_utilization_pct']}%), "
                f"leaving ₹{b['total_remaining']:,.2f} for the remaining {b['days_left_in_month']} day(s) "
                f"(safe daily allowance: ₹{b['safe_daily_allowance']:,.2f}/day)."
            )

        if not parts:
            math_proof = {
                "total_income": f"₹{summary['total_income']:,.2f}",
                "total_expense": f"₹{summary['total_expense']:,.2f}",
                "net_savings": f"₹{summary['net_savings']:,.2f}",
                "savings_rate_pct": f"{summary['savings_rate_pct']}%",
            }
            parts.append(
                f"Summary for {summary['month']}: Income ₹{summary['total_income']:,.2f}, Expenses ₹{summary['total_expense']:,.2f}, "
                f"Net Savings ₹{summary['net_savings']:,.2f} (Savings Rate: {summary['savings_rate_pct']}%)."
            )

        return " ".join(parts), math_proof


supervisor_agent = SupervisorAgent()
