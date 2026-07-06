# Bolo बोल - AI Multi-Agent Language Tutor

Bolo is an interactive, gamified regional and global language learning web application. It leverages a collaborative multi-agent architecture powered by Google Gemini to deliver highly engaging, conversational language tutoring. Bolo features custom roleplay scenarios, real-time phonetic pronunciation evaluations, and a 3D interactive vocabulary flashcard system with persistent gamification trackers.

---

## 🚀 Key Features

*   **Multi-Agent Orchestration**: Collaborative execution between three micro-agents (Evaluation, Memory, and Tutor) to tailor study plans to the user's weak spots.
*   **AI Roleplay Scenarios**: Immersive chat scenarios (Ordering Food, Check-in at Hotel, Bazaar Shopping, Directions) where the tutor acts in-character and guides you.
*   **Pronunciation Evaluation**: Real-time phonetic assessment of spoken words. Aligning text inputs to highlight correct words in green and mispronunciations in red.
*   **3D Interactive Flashcards**: Study vocabulary cards that flip in 3D using CSS perspective transforms. Click cards to reveal translations and listen to pronunciation.
*   **Study Streak & XP Gamification**: Daily XP progress bars and consecutive study streak counts with pulsing animations.
*   **Learn Any Language**: Fully supports Bengali, Tamil, Hindi, Telugu, Marathi, Kannada, Spanish, French, German, English, and **any custom language** of your choice.
*   **Dual Mode Deployment**: Runs in server-backed mode (Flask + SQLite) or serverless mode (offline simulation utilizing local storage).

---

## 🏗️ Multi-Agent Architecture & Workflow

Bolo orchestrates three micro-agents to manage conversation turns:

1.  **Evaluation Agent**: Reviews the user's input for grammatical correctness and compares speech-to-text pronunciation transcripts with expected targets, outputting aligned correctness feedback.
2.  **Memory Agent**: Updates the user profile database, keeping track of active grammatical, vocabulary, or phonetic weak spots and decrementing/boosting mastery scores.
3.  **Tutor Agent**: Gathers user weak spots and latest evaluation feedback to formulate a conversational response. Incorporates target language vocabulary pills and custom roleplay scenarios.

### Workflow Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Learner as "Learner (Browser)"
    participant Orchestrator as "Orchestrator Agent"
    participant Evaluator as "Evaluation Agent"
    participant Memory as "Memory Agent"
    participant Tutor as "Tutor Agent"
    participant DB as "Database (SQLite/LocalStorage)"

    Learner->>Orchestrator: Sends message & pronunciation audio context
    activate Orchestrator
    Orchestrator->>DB: Retrieves active weak spots
    DB-->>Orchestrator: Weak spots list
    Orchestrator->>Evaluator: Evaluate user message grammar & phonetics
    activate Evaluator
    Evaluator-->>Orchestrator: Correctness, highlighted errors & feedback
    deactivate Evaluator

    alt If Error Detected
        Orchestrator->>Memory: Decrement mastery and save new weak spot
        activate Memory
        Memory->>DB: Upsert weak spot in DB
        deactivate Memory
    else If Correct Usage
        Orchestrator->>Memory: Increment mastery score (+20%)
        activate Memory
        Memory->>DB: Update mastery score in DB
        deactivate Memory
    end

    Orchestrator->>Tutor: Formulate reply (incorporates weak spots & roleplay)
    activate Tutor
    Tutor-->>Orchestrator: Target language response, english translation & learning notes
    deactivate Tutor

    Orchestrator->>DB: Log message details & update XP/Streak
    Orchestrator-->>Learner: Final Payload (Reply, Evaluation, Logs, Weak Spots)
    deactivate Orchestrator
```

---

## 🛠️ Installation & Setup

### Requirements
*   Python 3.10 or higher
*   Google Chrome browser (for Web Speech API support)
*   A Gemini API Key (Optional; Bolo operates in offline mock-mode if keys are absent)

### Step-by-Step Installation

1.  **Clone this repository**:
    ```bash
    git clone https://github.com/arti0409/Bolo-Ai-Multi-Agent.git
    cd Bolo-Ai-Multi-Agent
    ```

2.  **Create and activate a virtual environment**:
    ```bash
    # Windows
    python -m venv venv
    venv\Scripts\activate

    # macOS/Linux
    python3 -m venv venv
    source venv/bin/activate
    ```

3.  **Install dependencies**:
    ```bash
    pip install -r backend/requirements.txt
    ```

4.  **Set your Google Gemini API Key**:
    *   **Windows (Command Prompt)**:
        ```cmd
        set GEMINI_API_KEY=your_api_key_here
        ```
    *   **macOS/Linux**:
        ```bash
        export GEMINI_API_KEY="your_api_key_here"
        ```

5.  **Initialize the Database**:
    The database will automatically initialize and run any necessary migrations on the first server boot.

---

## 🎮 Running the Application

### Option A: Local Dev Server (Flask)
Start the Flask backend server. It serves both the static frontend assets and the API endpoints on port `5000`:
```bash
python -m backend.app
```
Once started, visit [http://localhost:5000](http://localhost:5000) in Chrome.

### Option B: Automatic Public Tunnel (Windows)
Double-click the script [run_public.bat](file:///d:/capstone%20project/run_public.bat) in the root directory. This script:
1.  Launches the backend Flask server locally.
2.  Sets up an SSH tunnel using `localhost.run` to provide a secure public `https` link accessible from any mobile or desktop device.

---

## 🔬 Pronunciation Evaluation Mechanics

Bolo aligns words between the target script (e.g., Spanish or Bengali) and the user's vocal transcript to evaluate phonetic accuracy:

*   **Speech-to-Text Alignment**: Normalizes punctuation, standardizes casings, and splits strings into word tokens.
*   **Word Matching**: Scores are calculated by evaluating correct offsets.
*   **Scoring Thresholds**:
    *   **Green (Score >= 80%)**: Perfect pronunciation. Grants `+10 XP`.
    *   **Orange (50% <= Score < 80%)**: Good attempt but needs practice.
    *   **Red (Score < 50%)**: Words flagged as incorrect or missing. Automatically logged into the **Weak Spots** tracking list for future lessons.
