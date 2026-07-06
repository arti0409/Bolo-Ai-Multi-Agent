import sqlite3
import os
from datetime import datetime

DEFAULT_DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'bolo.db')

def get_connection(db_path=DEFAULT_DB_PATH):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn

def init_db(db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    
    # 1. User Profile
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_profile (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            target_language TEXT NOT NULL,
            level TEXT NOT NULL,
            api_key TEXT,
            streak_count INTEGER DEFAULT 1,
            last_activity_date TEXT,
            xp_score INTEGER DEFAULT 0,
            daily_xp_goal INTEGER DEFAULT 50,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Migration for existing databases
    for col, definition in [
        ("streak_count", "INTEGER DEFAULT 1"),
        ("last_activity_date", "TEXT"),
        ("xp_score", "INTEGER DEFAULT 0"),
        ("daily_xp_goal", "INTEGER DEFAULT 50")
    ]:
        try:
            cursor.execute(f"ALTER TABLE user_profile ADD COLUMN {col} {definition}")
        except sqlite3.OperationalError:
            pass # Column already exists
    
    # 2. Conversations
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            sender TEXT NOT NULL, -- 'user' or 'tutor'
            text TEXT NOT NULL,
            translation TEXT,
            pronunciation_score REAL,
            grammar_score REAL,
            correction TEXT,
            feedback TEXT
        )
    ''')
    
    # 3. Weak Spots
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS weak_spots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL, -- 'vocabulary', 'grammar', 'pronunciation'
            item TEXT NOT NULL, -- e.g., the word, verb, or rule
            details TEXT, -- feedback explanation
            review_count INTEGER DEFAULT 1,
            mastery_score INTEGER DEFAULT 30, -- 0 to 100
            last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(category, item)
        )
    ''')
    
    # 4. Agent Traces (Reasoning logs for inspectability)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS agent_traces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            agent_name TEXT NOT NULL,
            thought TEXT,
            input_data TEXT,
            output_data TEXT
        )
    ''')
    
    conn.commit()
    conn.close()

def save_user_profile(name, target_language, level, api_key, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    
    # Try to fetch current gamification stats to preserve them
    streak_count = 1
    last_activity_date = datetime.now().date().isoformat()
    xp_score = 0
    daily_xp_goal = 50
    
    try:
        cursor.execute('SELECT streak_count, last_activity_date, xp_score, daily_xp_goal FROM user_profile ORDER BY id DESC LIMIT 1')
        row = cursor.fetchone()
        if row:
            if row['streak_count'] is not None:
                streak_count = row['streak_count']
            if row['last_activity_date'] is not None:
                last_activity_date = row['last_activity_date']
            if row['xp_score'] is not None:
                xp_score = row['xp_score']
            if row['daily_xp_goal'] is not None:
                daily_xp_goal = row['daily_xp_goal']
    except Exception:
        pass
        
    # Delete existing profiles first (single user app)
    cursor.execute('DELETE FROM user_profile')
    
    cursor.execute('''
        INSERT INTO user_profile (name, target_language, level, api_key, streak_count, last_activity_date, xp_score, daily_xp_goal)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (name, target_language, level, api_key, streak_count, last_activity_date, xp_score, daily_xp_goal))
    
    conn.commit()
    conn.close()

def update_user_xp_and_streak(xp_delta, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    
    cursor.execute('SELECT id, streak_count, last_activity_date, xp_score, daily_xp_goal FROM user_profile ORDER BY id DESC LIMIT 1')
    row = cursor.fetchone()
    if row:
        current_streak = row['streak_count'] if row['streak_count'] is not None else 1
        last_date_str = row['last_activity_date']
        current_xp = row['xp_score'] if row['xp_score'] is not None else 0
        xp_goal = row['daily_xp_goal'] if row['daily_xp_goal'] is not None else 50
        
        today_str = datetime.now().date().isoformat()
        new_streak = current_streak
        
        if last_date_str:
            try:
                # Compare dates
                last_date = datetime.strptime(last_date_str, "%Y-%m-%d").date()
                today = datetime.now().date()
                delta = (today - last_date).days
                if delta == 1:
                    new_streak = current_streak + 1
                elif delta > 1:
                    new_streak = 1 # Reset streak if a day was missed
                # If delta == 0, keep same streak
            except Exception:
                new_streak = 1
        else:
            new_streak = 1
            
        new_xp = max(0, current_xp + xp_delta)
        
        cursor.execute('''
            UPDATE user_profile
            SET streak_count = ?, last_activity_date = ?, xp_score = ?
            WHERE id = ?
        ''', (new_streak, today_str, new_xp, row['id']))
        
    conn.commit()
    conn.close()

def get_user_profile(db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM user_profile ORDER BY id DESC LIMIT 1')
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None

def add_conversation_message(sender, text, translation=None, pronunciation_score=None, 
                             grammar_score=None, correction=None, feedback=None, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO conversations (sender, text, translation, pronunciation_score, grammar_score, correction, feedback)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (sender, text, translation, pronunciation_score, grammar_score, correction, feedback))
    message_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return message_id

def get_conversations(limit=50, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM conversations ORDER BY timestamp ASC LIMIT ?', (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def upsert_weak_spot(category, item, details=None, count_delta=1, mastery_delta=-10, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    
    # Check if weak spot exists
    cursor.execute('SELECT id, review_count, mastery_score FROM weak_spots WHERE category = ? AND item = ?', (category, item))
    row = cursor.fetchone()
    
    now = datetime.now().isoformat()
    if row:
        # Update
        new_count = row['review_count'] + count_delta
        new_mastery = max(0, min(100, row['mastery_score'] + mastery_delta))
        cursor.execute('''
            UPDATE weak_spots 
            SET review_count = ?, mastery_score = ?, details = COALESCE(?, details), last_seen = ?
            WHERE id = ?
        ''', (new_count, new_mastery, details, now, row['id']))
    else:
        # Insert new
        initial_mastery = max(0, min(100, 30 + mastery_delta))
        cursor.execute('''
            INSERT INTO weak_spots (category, item, details, review_count, mastery_score, last_seen)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (category, item, details, count_delta, initial_mastery, now))
        
    conn.commit()
    conn.close()

def get_weak_spots(limit=30, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM weak_spots ORDER BY last_seen DESC LIMIT ?', (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def save_agent_trace(agent_name, thought, input_data, output_data, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO agent_traces (agent_name, thought, input_data, output_data)
        VALUES (?, ?, ?, ?)
    ''', (agent_name, thought, str(input_data), str(output_data)))
    conn.commit()
    conn.close()

def get_recent_agent_traces(limit=20, db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM agent_traces ORDER BY timestamp DESC LIMIT ?', (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def reset_db(db_path=DEFAULT_DB_PATH):
    conn = get_connection(db_path)
    cursor = conn.cursor()
    cursor.execute('DROP TABLE IF EXISTS user_profile')
    cursor.execute('DROP TABLE IF EXISTS conversations')
    cursor.execute('DROP TABLE IF EXISTS weak_spots')
    cursor.execute('DROP TABLE IF EXISTS agent_traces')
    conn.commit()
    conn.close()
    init_db(db_path)
