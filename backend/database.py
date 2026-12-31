"""
FinAgent Database Module (SQLite — aligned with Capstone Report Figure 7.7 ER Diagram)
Tables:
  - users (user_id, name, email, password_hash, monthly_income, currency, created_at)
  - categories (category_id, name, parent_id, is_user_defined)
  - merchant_category_rules (user correction memory for FR2)
  - transactions (transaction_id, user_id, category_id, date, merchant, description, category, amount, type, source, category_confidence, is_recurring)
  - anomalies (anomaly_id, user_id, txn_id, z_score, reason, explanation, status)
  - recurring_payments (recurring_id, user_id, merchant, category, avg_amount, period_days, frequency, occurrences, next_due, status)
  - budgets (budget_id, user_id, month, total_income, created_at)
  - budget_lines (line_id, budget_id, user_id, category_id, category, planned_amount, actual_amount)
  - savings_goals (goal_id, user_id, title, target_amount, current_amount, deadline, created_at)
  - recommendations (rec_id, user_id, created_at, priority, category, action, rationale, potential_savings, status)
  - guardrail_logs (NFR1 / Table 4.3 numeric verification audit trail)
  - chat_conversations, chat_messages, password_resets
"""

import sqlite3
import os
from typing import Optional

DB_PATH = os.path.join(os.path.dirname(__file__), "finagent.db")

DEFAULT_CATEGORIES = [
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


def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 30000")
    return conn


def _ensure_column(cursor: sqlite3.Cursor, table: str, col: str, ddl: str):
    cursor.execute(f"PRAGMA table_info({table})")
    existing = {row[1] for row in cursor.fetchall()}
    if col not in existing:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}")


def get_or_create_category_id(cursor: sqlite3.Cursor, name: str, is_user_defined: int = 0) -> int:
    clean = (name or "Miscellaneous").strip() or "Miscellaneous"
    cursor.execute("SELECT category_id FROM categories WHERE LOWER(name) = LOWER(?)", (clean,))
    row = cursor.fetchone()
    if row:
        return int(row[0])
    cursor.execute(
        "INSERT INTO categories (name, parent_id, is_user_defined) VALUES (?, NULL, ?)",
        (clean, is_user_defined),
    )
    return int(cursor.lastrowid)


def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # 1. USER (ER Diagram: user_id, name, monthly_income, currency, created_at + auth fields)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        user_id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        monthly_income REAL DEFAULT 0.0,
        currency TEXT DEFAULT 'INR',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)
    _ensure_column(cursor, "users", "monthly_income", "REAL DEFAULT 0.0")
    _ensure_column(cursor, "users", "currency", "TEXT DEFAULT 'INR'")

    # 2. CATEGORY (ER Diagram: category_id, name, parent_id, is_user_defined)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS categories (
        category_id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        parent_id INTEGER,
        is_user_defined INTEGER DEFAULT 0,
        FOREIGN KEY (parent_id) REFERENCES categories(category_id) ON DELETE SET NULL
    );
    """)
    for cat in DEFAULT_CATEGORIES:
        cursor.execute(
            "INSERT OR IGNORE INTO categories (name, parent_id, is_user_defined) VALUES (?, NULL, 0)",
            (cat,),
        )

    # 3. FR2 User Category Correction Memory (reuses user corrections on later transactions)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS merchant_category_rules (
        rule_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        normalized_merchant TEXT NOT NULL,
        category_id INTEGER,
        category_name TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL,
        UNIQUE(user_id, normalized_merchant)
    );
    """)

    # 4. TRANSACTION (ER Diagram: txn_id, user_id, category_id, txn_date, merchant, description, amount, type, source, category_confidence)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS transactions (
        transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        category_id INTEGER,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        merchant TEXT,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
        source TEXT DEFAULT 'manual',
        category_confidence REAL DEFAULT 1.0,
        is_recurring INTEGER DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL
    );
    """)
    _ensure_column(cursor, "transactions", "category_id", "INTEGER")
    _ensure_column(cursor, "transactions", "merchant", "TEXT")
    _ensure_column(cursor, "transactions", "source", "TEXT DEFAULT 'manual'")
    _ensure_column(cursor, "transactions", "category_confidence", "REAL DEFAULT 1.0")

    # 5. ANOMALY (ER Diagram: anomaly_id, txn_id, z_score, reason (outlier/duplicate), status (open/dismissed))
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS anomalies (
        anomaly_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        txn_id INTEGER NOT NULL UNIQUE,
        z_score REAL,
        reason TEXT NOT NULL CHECK(reason IN ('outlier', 'duplicate')),
        explanation TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'dismissed')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        FOREIGN KEY (txn_id) REFERENCES transactions(transaction_id) ON DELETE CASCADE
    );
    """)

    # 6. RECURRING_PAYMENT (ER Diagram: recurring_id, user_id, merchant, avg_amount, period_days, next_due, status)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS recurring_payments (
        recurring_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        merchant TEXT NOT NULL,
        category TEXT DEFAULT 'Bills & Utilities',
        avg_amount REAL NOT NULL,
        period_days INTEGER NOT NULL,
        frequency TEXT NOT NULL DEFAULT 'monthly',
        occurrences INTEGER NOT NULL DEFAULT 3,
        next_due TEXT,
        last_billed TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        UNIQUE(user_id, merchant)
    );
    """)

    # 7. BUDGET (ER Diagram: budget_id, user_id, month, total_income)
    # Keep compatibility with legacy category-row budgets table while adding normalized budget_plans + budget_lines
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS budgets (
        budget_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        category TEXT NOT NULL,
        spending_limit REAL NOT NULL,
        month TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        UNIQUE(user_id, category, month)
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS budget_plans (
        plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        month TEXT NOT NULL,
        total_income REAL NOT NULL DEFAULT 0.0,
        commitments_total REAL NOT NULL DEFAULT 0.0,
        allocations_total REAL NOT NULL DEFAULT 0.0,
        goal_savings_total REAL NOT NULL DEFAULT 0.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        UNIQUE(user_id, month)
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS budget_lines (
        line_id INTEGER PRIMARY KEY AUTOINCREMENT,
        budget_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        category_id INTEGER,
        category TEXT NOT NULL,
        planned_amount REAL NOT NULL,
        actual_amount REAL NOT NULL DEFAULT 0.0,
        FOREIGN KEY (budget_id) REFERENCES budget_plans(plan_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL,
        UNIQUE(budget_id, category)
    );
    """)

    # 8. SAVINGS_GOAL (ER Diagram: goal_id, user_id, name/title, target_amount G, saved_amount S, deadline)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS savings_goals (
        goal_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        target_amount REAL NOT NULL,
        current_amount REAL NOT NULL DEFAULT 0.0,
        deadline TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );
    """)

    # 9. RECOMMENDATION (ER Diagram: rec_id, user_id, created_at, priority, action, rationale, status)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS recommendations (
        recommendation_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        recommendation TEXT NOT NULL,
        reason TEXT NOT NULL,
        category TEXT,
        priority TEXT DEFAULT 'MEDIUM',
        potential_savings REAL DEFAULT 0.0,
        status TEXT DEFAULT 'open',
        date TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );
    """)
    _ensure_column(cursor, "recommendations", "priority", "TEXT DEFAULT 'MEDIUM'")
    _ensure_column(cursor, "recommendations", "status", "TEXT DEFAULT 'open'")

    # 10. GUARDRAIL_LOGS (NFR1 & Table 4.3: 100% numeric verification log)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS guardrail_logs (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        query TEXT NOT NULL,
        passed INTEGER NOT NULL DEFAULT 1,
        checked_numbers INTEGER NOT NULL DEFAULT 0,
        mismatched_numbers TEXT DEFAULT '[]',
        action_taken TEXT NOT NULL DEFAULT 'passed',
        latency_ms REAL DEFAULT 0.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );
    """)

    # 11. Password Resets
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS password_resets (
        reset_id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        reset_code TEXT NOT NULL,
        expires_at REAL NOT NULL,
        used INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 12. Chat Conversations & Messages (clean single-LLM assistant threads)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS chat_conversations (
        conversation_id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS chat_messages (
        message_id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
        content TEXT NOT NULL,
        proof TEXT,
        metadata TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (conversation_id) REFERENCES chat_conversations(conversation_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );
    """)

    # Drop legacy gamification tables if present in old local DB
    cursor.execute("DROP TABLE IF EXISTS finny_gamification_profiles;")
    cursor.execute("DROP TABLE IF EXISTS finny_user_challenges;")
    cursor.execute("DROP TABLE IF EXISTS finny_user_badges;")

    # Indices
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, date DESC);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_anom_user_status ON anomalies(user_id, status);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_rec_user ON recurring_payments(user_id, status);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_rules_user ON merchant_category_rules(user_id, normalized_merchant);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_chat_conv_user ON chat_conversations(user_id, updated_at DESC);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_chat_msg_conv ON chat_messages(conversation_id, created_at ASC);")

    conn.commit()
    conn.close()


if __name__ == "__main__":
    init_db()
    print("Database schema initialized cleanly at", DB_PATH)
