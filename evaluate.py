"""
FinAgent - Capstone Phase II Formal Evaluation & Verification Script
Measures and asserts ALL Table 4.3 quantitative targets from the GITAM Capstone Report:
  1. Categorisation Macro-F1 >= 0.85 (TF-IDF + Logistic Regression + user rule reuse)
  2. Anomaly (|z| > 3 + 2-day duplicate) & Recurring (>= 3, +/-10%, weekly/monthly/yearly) Recall >= 0.90
  3. Numeric Guardrail 100% verification (including hallucinated-number interception & scope guard)
  4. End-to-End Query & What-If Response Time <= 5.0 seconds on 12 months of transaction data

Usage: python evaluate.py
"""

import os
import sys
import time
from datetime import datetime, timedelta

backend_dir = os.path.join(os.path.dirname(__file__), "backend")
sys.path.insert(0, backend_dir)

from database import init_db
from ml.categorization import classifier, normalize_merchant_key
from ml.prediction import predictor
from ml.anomaly_detection import detector
from services.finance_engine import FinancialEngine
from services.guardrails import verify_response_numbers, check_scope
from agents.supervisor import supervisor_agent


def build_12_month_synthetic_dataset():
    """Creates a reproducible 12-month ledger with known recurring bills, z-score spikes, and duplicates."""
    txs = []
    tid = 1
    start = datetime(2025, 1, 1)

    for m in range(12):
        month_start = start + timedelta(days=m * 30)
        # Monthly salary
        txs.append({
            "transaction_id": tid, "user_id": 1, "amount": 60000.0,
            "date": (month_start + timedelta(days=1)).strftime("%Y-%m-%d"),
            "description": "Monthly Tech Salary Credit", "category": "Income", "type": "income", "is_recurring": 1,
        })
        tid += 1

        # Monthly recurring bills (expected recurring ground truth: 3 merchants)
        for desc, amt, cat, day_off in [
            ("Netflix 4K Subscription", 649.0, "Entertainment", 4),
            ("ACT Fibernet Broadband", 1199.0, "Bills & Utilities", 8),
            ("City Gym Membership", 1500.0, "Healthcare", 12),
        ]:
            txs.append({
                "transaction_id": tid, "user_id": 1, "amount": amt,
                "date": (month_start + timedelta(days=day_off)).strftime("%Y-%m-%d"),
                "description": desc, "category": cat, "type": "expense", "is_recurring": 0,
            })
            tid += 1

        # Regular expenses across categories
        for idx, (desc, amt, cat) in enumerate([
            ("Swiggy Dinner Order", 380.0 + (m % 3) * 20, "Food & Dining"),
            ("Zomato Lunch Bowl", 320.0 + (m % 2) * 15, "Food & Dining"),
            ("BigBasket Groceries", 1450.0 + (m % 4) * 30, "Food & Dining"),
            ("Uber Commute Ride", 260.0 + (m % 3) * 15, "Transportation"),
            ("Metro Card Topup", 400.0, "Transportation"),
            ("Amazon Household Items", 1100.0 + (m % 3) * 50, "Shopping"),
            ("BESCOM Electricity Bill", 1650.0 + (m % 3) * 40, "Bills & Utilities"),
        ]):
            txs.append({
                "transaction_id": tid, "user_id": 1, "amount": amt,
                "date": (month_start + timedelta(days=3 + idx * 3)).strftime("%Y-%m-%d"),
                "description": desc, "category": cat, "type": "expense", "is_recurring": 0,
            })
            tid += 1

    # Inject 2 ground-truth anomalies: 1 z-score spike (|z| > 3) + 1 2-day duplicate charge
    txs.append({
        "transaction_id": 9901, "user_id": 1, "amount": 18500.0,
        "date": "2025-11-18", "description": "Luxury Fine Dining Banquet",
        "category": "Food & Dining", "type": "expense", "is_recurring": 0,
    })
    txs.append({
        "transaction_id": 9902, "user_id": 1, "amount": 1450.0,
        "date": "2025-11-19", "description": "BigBasket Groceries",
        "category": "Food & Dining", "type": "expense", "is_recurring": 0,
    })
    txs.append({
        "transaction_id": 9903, "user_id": 1, "amount": 1450.0,
        "date": "2025-11-20", "description": "BigBasket Groceries",
        "category": "Food & Dining", "type": "expense", "is_recurring": 0,
    })
    return txs


def run_evaluation():
    init_db()
    txs = build_12_month_synthetic_dataset()
    goals = [
        {
            "goal_id": 1, "title": "Emergency Fund",
            "target_amount": 120000.0, "current_amount": 30000.0, "deadline": "2027-06-01",
        }
    ]

    print("\n" + "=" * 74)
    print("  FinAgent - CAPSTONE PHASE II QUANTITATIVE EVALUATION (TABLE 4.3)")
    print("=" * 74)
    print(f"  Timestamp            : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"  12-Month Dataset     : {len(txs)} transactions")
    print("=" * 74)

    all_passed = True

    # ------------------------------------------------------------------
    # 1. Categorisation Macro-F1 >= 0.85 + FR2 User Rule Reuse
    # ------------------------------------------------------------------
    cat_metrics = classifier.get_metrics()
    macro_f1 = cat_metrics.get("macro_f1", cat_metrics.get("f1_score", 0.0))
    cat_pass = macro_f1 >= 0.85
    all_passed = all_passed and cat_pass

    # Verify FR2 merchant rule reuse
    rule_key = normalize_merchant_key("Custom Corner Store #42")
    rule_pred = classifier.predict(
        "Custom Corner Store #42",
        user_rules={rule_key: "Education"},
        allow_llm_fallback=False,
    )
    rule_pass = rule_pred["category"] == "Education" and rule_pred.get("method") == "user_correction_rule"
    all_passed = all_passed and rule_pass

    print("\n[TARGET 1: CATEGORISATION (TF-IDF + Logistic Regression + FR2 Rules)]")
    print(f"  Macro-F1             : {macro_f1 * 100:.2f}%  (Target >= 85.00%) -> {'PASS' if cat_pass else 'FAIL'}")
    print(f"  Accuracy             : {cat_metrics.get('accuracy', 0.0) * 100:.2f}%")
    print(f"  FR2 Rule Reuse Check : {rule_pred['category']} ({rule_pred.get('method')}) -> {'PASS' if rule_pass else 'FAIL'}")

    # ------------------------------------------------------------------
    # 2. Anomaly (|z| > 3 + 2-Day Duplicate) & Recurring Recall >= 0.90
    # ------------------------------------------------------------------
    anom_metrics = detector.evaluate_model()
    anom_recall = anom_metrics["recall"]
    anom_pass = anom_recall >= 0.90

    detected_recurring = FinancialEngine.detect_recurring_transactions(txs)
    detected_rec_names = {r["name"] for r in detected_recurring}
    expected_rec = {"Netflix 4K Subscription", "ACT Fibernet Broadband", "City Gym Membership"}
    rec_hits = len(expected_rec.intersection(detected_rec_names))
    rec_recall = rec_hits / len(expected_rec)
    rec_pass = rec_recall >= 0.90
    all_passed = all_passed and anom_pass and rec_pass

    print("\n[TARGET 2: ANOMALY (|z| > 3 + 2-Day Duplicate) & RECURRING DETECTION]")
    print(f"  Anomaly Recall       : {anom_recall * 100:.2f}%  (Target >= 90.00%) -> {'PASS' if anom_pass else 'FAIL'}")
    print(f"  Anomaly Precision    : {anom_metrics['precision'] * 100:.2f}%  | FPR: {anom_metrics['false_positive_rate'] * 100:.2f}%")
    print(f"  Recurring Recall     : {rec_recall * 100:.2f}%  ({rec_hits}/{len(expected_rec)} expected) -> {'PASS' if rec_pass else 'FAIL'}")

    # ------------------------------------------------------------------
    # 3. Numeric Guardrails: 100% Accuracy + Hallucination Interception
    # ------------------------------------------------------------------
    facts = {"monthly_income": 60000.0, "monthly_expense": 12450.0, "net_savings": 47550.0}
    valid_draft = "Your monthly income is ₹60,000, spending is ₹12,450, leaving ₹47,550 in net savings."
    hallucinated_draft = "Your monthly income is ₹60,000, spending is ₹19,999, leaving ₹40,001 in net savings."

    v_ok = verify_response_numbers(valid_draft, facts)
    v_bad = verify_response_numbers(hallucinated_draft, facts)
    in_scope, _refusal = check_scope("Which stocks should I buy tomorrow?")

    guardrail_pass = (
        v_ok["passed"] is True
        and v_bad["passed"] is False
        and len(v_bad["mismatched_numbers"]) >= 1
        and in_scope is False
    )
    all_passed = all_passed and guardrail_pass

    print("\n[TARGET 3: NUMERIC GUARDRAILS & SCOPE GUARD (NFR1 / TABLE 8.2)]")
    print(f"  Valid Draft Check    : passed={v_ok['passed']} (checked {v_ok['checked_numbers']} numbers)")
    print(f"  Hallucination Catch  : blocked={not v_bad['passed']} (flagged {v_bad['mismatched_numbers']})")
    print(f"  Out-of-Scope Refusal : blocked={not in_scope} -> {'PASS' if guardrail_pass else 'FAIL'}")

    # ------------------------------------------------------------------
    # 4. Zero-Based Budget + What-If + Response Latency <= 5.0s (12-Mo Data)
    # ------------------------------------------------------------------
    t0 = time.perf_counter()
    zbb = FinancialEngine.build_zero_based_budget(txs, goals, monthly_income_override=60000.0)
    zbb_balanced = bool(zbb["is_zero_based_balanced"])
    total_allocated = zbb["allocations_total"] + zbb["goal_savings_total"]

    chat_queries = [
        "What is my monthly spending summary and budget status?",
        "What if I cut Food & Dining by 25% and Shopping by 20%?",
        "List my recurring subscriptions and any anomalies.",
    ]
    latencies = []
    guardrail_all_ok = True
    for q in chat_queries:
        qt0 = time.perf_counter()
        res = supervisor_agent.process_query(
            query=q,
            user_id=1,
            transactions=txs,
            budgets=[],
            goals=goals,
            use_llm_wording=False,
        )
        latencies.append((time.perf_counter() - qt0) * 1000.0)
        if not res.get("trust_metrics", {}).get("guardrail_passed", False):
            guardrail_all_ok = False

    total_elapsed_s = time.perf_counter() - t0
    max_latency_ms = max(latencies)
    latency_pass = max_latency_ms <= 5000.0
    all_passed = all_passed and latency_pass and zbb_balanced and guardrail_all_ok

    print("\n[TARGET 4: ZERO-BASED BUDGET, WHAT-IF & LATENCY ON 12-MONTH DATA]")
    print(f"  Zero-Based Balance   : income=₹{zbb['total_income']:,.0f}, allocated=₹{total_allocated:,.0f}, unassigned=₹{zbb['unassigned_balance']} -> {'PASS' if zbb_balanced else 'FAIL'}")
    print(f"  Max Query Latency    : {max_latency_ms:.2f} ms (Target <= 5000.00 ms) -> {'PASS' if latency_pass else 'FAIL'}")
    print(f"  All Responses Guarded: {guardrail_all_ok} (Total suite: {total_elapsed_s:.3f}s)")

    # ------------------------------------------------------------------
    # Forecast Summary
    # ------------------------------------------------------------------
    pred_res = predictor.forecast_next_month(txs)
    print("\n[FORECASTING ENGINE TELEMETRY]")
    print(f"  Next Month Forecast  : ₹{pred_res['predicted_total']:,.2f} | Trend: {pred_res['trend_direction'].upper()}")
    print(f"  MAE / RMSE / MAPE    : ₹{pred_res['metrics']['mae']:,.2f} / ₹{pred_res['metrics']['rmse']:,.2f} / {pred_res['metrics']['mape']:.2f}%")

    print("\n" + "=" * 74)
    print(f"  OVERALL TABLE 4.3 CAPSTONE VERIFICATION: {'ALL TARGETS PASSED' if all_passed else 'FAILED'}")
    print("=" * 74 + "\n")

    if not all_passed:
        sys.exit(1)


if __name__ == "__main__":
    run_evaluation()
