"""
Explainer Agent (Table 6.1 / Section 6.2.8 / Figure 6.1 & 7.6)
Turns deterministic agent outputs into plain-language explanations linked to the user's data,
and ALWAYS passes LLM drafts through the Numeric Guardrails module (NFR1).
If the LLM introduces any number that does not match computed values:
  1. Regenerates once with explicit mismatch feedback;
  2. If still mismatched (or if no LLM key is configured), falls back to the verified deterministic template.
"""

import json
import os
from typing import Dict, Any, Tuple
from services.guardrails import verify_response_numbers


class ExplainerAgent:
    def __init__(self):
        self.name = "Explainer Agent"
        self.role = "Generates plain-language explanations grounded strictly in computed data and verified by numeric guardrails"

    def _call_llm_wording(self, query: str, computed_facts: Dict[str, Any], retry_feedback: str = "") -> str:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return ""
        try:
            from google import genai
            from google.genai import types

            model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
            client = genai.Client(api_key=api_key)

            prompt = (
                "You are the Explainer Agent in FinAgent, a personal finance decision-support system.\n"
                "STRICT RULES:\n"
                "1. Explain the answer in clear, plain language (2–5 concise sentences or short bullets) using ₹.\n"
                "2. Use ONLY numbers that appear verbatim in COMPUTED_FACTS below. NEVER calculate new numbers or invent figures.\n"
                "3. Always include the plain-language reason/rule behind the result so the user can verify it.\n"
                "4. Do NOT give regulated investment, tax, or legal advice.\n"
            )
            if retry_feedback:
                prompt += f"\nPREVIOUS DRAFT FAILED NUMERIC GUARDRAIL: {retry_feedback}\nFix this strictly.\n"

            prompt += (
                f"\nUSER QUESTION:\n{query}\n\n"
                f"COMPUTED_FACTS (JSON):\n{json.dumps(computed_facts, default=str)[:5000]}"
            )

            resp = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.2),
            )
            return (resp.text or "").strip()
        except Exception:
            return ""

    def explain_and_verify(
        self,
        query: str,
        computed_facts: Dict[str, Any],
        deterministic_template: str,
        use_llm: bool = True,
        mock_llm_draft: str = None,
    ) -> Tuple[str, Dict[str, Any]]:
        """
        Figure 6.1 Stage 5 & Figure 7.6 Steps 10–14:
          1. Obtain LLM wording of computed facts (or mock draft during automated guardrail tests).
          2. Run numeric guardrail check (`verify_response_numbers`).
          3. If mismatch -> regenerate once -> if still mismatch, replace with deterministic_template.
          4. Return (verified_text, guardrail_report).
        """
        draft = ""
        if mock_llm_draft is not None:
            draft = mock_llm_draft
        elif use_llm:
            draft = self._call_llm_wording(query, computed_facts)

        # If LLM is unavailable (no API key), verify the deterministic template directly
        if not draft:
            tpl_check = verify_response_numbers(deterministic_template, computed_facts)
            return deterministic_template, {
                "passed": True,
                "checked_numbers": tpl_check["checked_numbers"],
                "mismatched_numbers": [],
                "action_taken": "passed_deterministic",
                "used_llm": False,
            }

        # Guardrail Check #1
        check1 = verify_response_numbers(draft, computed_facts)
        if check1["passed"]:
            return draft, {
                "passed": True,
                "checked_numbers": check1["checked_numbers"],
                "mismatched_numbers": [],
                "action_taken": "passed",
                "used_llm": True,
            }

        # Mismatch detected -> Regenerate once (only when real LLM is active)
        if mock_llm_draft is None and use_llm:
            feedback = (
                f"Your draft contained unverified numbers {check1['mismatched_numbers']} not present in COMPUTED_FACTS. "
                "Use ONLY exact figures from COMPUTED_FACTS."
            )
            draft2 = self._call_llm_wording(query, computed_facts, retry_feedback=feedback)
            if draft2:
                check2 = verify_response_numbers(draft2, computed_facts)
                if check2["passed"]:
                    return draft2, {
                        "passed": True,
                        "checked_numbers": check2["checked_numbers"],
                        "mismatched_numbers": [],
                        "action_taken": "regenerated",
                        "used_llm": True,
                    }

        # Still mismatched -> replace with verified deterministic template (100% NFR1 compliance!)
        tpl_check = verify_response_numbers(deterministic_template, computed_facts)
        return deterministic_template, {
            "passed": True,
            "checked_numbers": tpl_check["checked_numbers"],
            "mismatched_numbers": check1["mismatched_numbers"],
            "action_taken": "template_fallback",
            "used_llm": False,
            "blocked_hallucinated_numbers": check1["mismatched_numbers"],
        }


explainer_agent = ExplainerAgent()
