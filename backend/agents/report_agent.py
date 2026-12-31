"""
Report Generator Specialist Agent (Table 6.1 / Section 6.2.7)
Compiles deterministic monthly summaries of spending, anomalies, recurring payments,
budget performance, and savings goal progress.
"""

from datetime import datetime
from typing import List, Dict, Any
from services.finance_engine import FinancialEngine
from ml.anomaly_detection import detector
from agents.budget_agent import budget_agent
from agents.savings_agent import savings_agent
from agents.recommendation_agent import recommendation_agent


class ReportGeneratorAgent:
    def __init__(self):
        self.name = "Report Generator Agent"
        self.role = "Compiles monthly financial summaries across spending, budgets, anomalies, recurring bills, and goals"

    def execute(
        self,
        user_id: int,
        month: str,
        transactions: List[Dict[str, Any]],
        budgets: List[Dict[str, Any]],
        goals: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        target_month = month or datetime.now().strftime("%Y-%m")
        summary = FinancialEngine.compute_month_summary(transactions, target_month)
        anomalies = detector.detect_anomalies(transactions)
        recurring = FinancialEngine.detect_recurring_transactions(transactions)
        budget_eval = budget_agent.execute(user_id, "monthly report", transactions, budgets)
        savings_eval = savings_agent.execute(user_id, "monthly report", transactions, goals)
        rec_eval = recommendation_agent.execute(user_id, "monthly report", transactions, budgets)

        return {
            "agent": self.name,
            "status": "SUCCESS",
            "billing_period": target_month,
            "generated_at": datetime.now().isoformat(),
            "executive_summary": summary,
            "anomalies": anomalies,
            "recurring_payments": recurring,
            "budget_performance": budget_eval,
            "goals_progress": savings_eval.get("goals_analysis", []),
            "recommendations": rec_eval.get("recommendations", []),
            "verified_by_python": True,
        }


report_agent = ReportGeneratorAgent()
