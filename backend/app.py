import os
from flask import Flask, jsonify, request, send_from_directory
from backend.database import (
    init_db, save_user_profile, get_user_profile, 
    add_conversation_message, get_conversations, 
    get_weak_spots, upsert_weak_spot, reset_db,
    update_user_xp_and_streak, DEFAULT_DB_PATH
)
from backend.agents import OrchestratorAgent, call_gemini

app = Flask(__name__, static_folder='../frontend', static_url_path='')

# Ensure DB is initialized
init_db()

# Enable CORS manually
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

# Serve Frontend SPA
@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

# API Key check helper
def get_api_key_or_env():
    profile = get_user_profile()
    if profile and profile.get('api_key'):
        return profile['api_key']
    return os.environ.get('GEMINI_API_KEY')

@app.route('/api/onboard', methods=['POST'])
def onboard():
    try:
        data = request.json or {}
        name = data.get('name')
        target_language = data.get('target_language')
        level = data.get('level', 'Beginner')
        api_key = data.get('api_key')
        
        if not name or not target_language:
            return jsonify({"success": False, "error": "Name and target language are required"}), 400
            
        save_user_profile(name, target_language, level, api_key)
        
        # Save a welcome message from the tutor in the conversation history
        welcome_msgs = {
            "Bengali": f"স্বাগতম {name}! আমি বোলো, আপনার বাংলা শিক্ষক। আজ আমরা কি নিয়ে কথা বলবো?",
            "Tamil": f"வணக்கம் {name}! நான் போலோ, உங்கள் தமிழ் ஆசிரியர். இன்று நாம் எதை பற்றி பேசலாம்?",
            "Hindi": f"नमस्ते {name}! मैं बोलो हूँ, आपका हिंदी शिक्षक। आज हम किस बारे में बात करेंगे?",
            "Telugu": f"స్వాగతం {name}! నేను బోలో, మీ తెలుగు ట్యూటర్ ని. ఈరోజు మనం దేని గురించి మాట్లాడుకుందాం?",
            "Marathi": f"स्वागत आहे {name}! मी बोलो, तुमचा मराठी शिक्षक. आज आपण कशाबद्दल बोलणार आहोत?",
            "Kannada": f"ಸ್ವಾಗತ {name}! ನಾನು ಬೋಲೋ, ನಿಮ್ಮ ಕನ್ನಡ ಶಿಕ್ಷಕ. ಇಂದು ನಾವು ಯಾವುದರ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?",
            "Spanish": f"¡Bienvenido {name}! Soy Bolo, tu tutor de español. ¿De qué hablaremos hoy?",
            "French": f"Bienvenue {name} ! Je suis Bolo, ton tuteur de français. De quoi allons-nous parler aujourd'hui ?",
            "German": f"Willkommen {name}! Ich bin Bolo, dein Deutschlehrer. Worüber wollen wir heute sprechen?",
            "English": f"Hello {name}! I am Bolo, your English tutor. What shall we talk about today?"
        }
        
        welcome_translations = {
            "Bengali": f"Welcome {name}! I am Bolo, your Bengali tutor. What shall we talk about today?",
            "Tamil": f"Welcome {name}! I am Bolo, your Tamil tutor. What shall we talk about today?",
            "Hindi": f"Welcome {name}! I am Bolo, your Hindi tutor. What shall we talk about today?",
            "Telugu": f"Welcome {name}! I am Bolo, your Telugu tutor. What shall we talk about today?",
            "Marathi": f"Welcome {name}! I am Bolo, your Marathi tutor. What shall we talk about today?",
            "Kannada": f"Welcome {name}! I am Bolo, your Kannada tutor. What shall we talk about today?",
            "Spanish": f"Welcome {name}! I am Bolo, your Spanish tutor. What shall we talk about today?",
            "French": f"Welcome {name}! I am Bolo, your French tutor. What shall we talk about today?",
            "German": f"Welcome {name}! I am Bolo, your German tutor. What shall we talk about today?",
            "English": f"Welcome {name}! I am Bolo, your English tutor. What shall we talk about today?"
        }
        
        msg = welcome_msgs.get(target_language, f"Hello {name}!")
        trans = welcome_translations.get(target_language, "Welcome!")
        
        # Clear existing conversation to start fresh
        conn = init_db() # re-init or clear tables if needed
        # We don't reset_db here to keep memory, but we can clear conversation history
        from backend.database import get_connection
        db_conn = get_connection()
        db_conn.cursor().execute('DELETE FROM conversations')
        db_conn.commit()
        db_conn.close()
        
        # Add tutor welcome message
        add_conversation_message(
            sender='tutor',
            text=msg,
            translation=trans,
            feedback="Starting a fresh language journey!"
        )
        
        return jsonify({
            "success": True, 
            "message": "Onboarding complete!", 
            "welcome_message": msg,
            "welcome_translation": trans
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/change-language', methods=['POST'])
def change_language():
    try:
        data = request.json
        new_language = data.get('target_language')
        if not new_language:
            return jsonify({"success": False, "error": "target_language is required"}), 400
            
        profile = get_user_profile()
        if not profile:
            return jsonify({"success": False, "error": "User profile not found"}), 400
            
        # Reset DB tables first (except profile)
        reset_db()
        
        # Save updated profile
        save_user_profile(profile['name'], new_language, profile['level'], profile['api_key'])
        
        # Save a welcome message from the tutor in the conversation history
        welcome_msgs = {
            "Bengali": f"স্বাগতম {profile['name']}! আমি বোলো, আপনার বাংলা শিক্ষক। আজ আমরা কি নিয়ে কথা বলবো?",
            "Tamil": f"வணக்கம் {profile['name']}! நான் போலோ, உங்கள் தமிழ் ஆசிரியர். இன்று நாம் எதை பற்றி பேசலாம்?",
            "Hindi": f"नमस्ते {profile['name']}! मैं बोलो हूँ, आपका हिंदी शिक्षक। आज हम किस बारे में बात करेंगे?",
            "Telugu": f"స్వాగతం {profile['name']}! నేను బోలో, మీ తెలుగు ట్యూటర్ ని. ఈరోజు మనం దేని గురించి మాట్లాడుకుందాం?",
            "Marathi": f"स्वागत आहे {profile['name']}! मी बोलो, तुमचा मराठी शिक्षक. आज आपण कशाबद्दल बोलणार आहोत?",
            "Kannada": f"ಸ್ವಾಗತ {profile['name']}! ನಾನು ಬೋಲೋ, ನಿಮ್ಮ ಕನ್ನಡ ಶಿಕ್ಷಕ. ಇಂದು ನಾವು ಯಾವುದರ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?",
            "Spanish": f"¡Bienvenido {profile['name']}! Soy Bolo, tu tutor de español. ¿De qué hablaremos hoy?",
            "French": f"Bienvenue {profile['name']} ! Je suis Bolo, ton tuteur de français. De quoi allons-nous parler aujourd'hui ?",
            "German": f"Willkommen {profile['name']}! Ich bin Bolo, dein Deutschlehrer. Worüber wollen wir heute sprechen?",
            "English": f"Hello {profile['name']}! I am Bolo, your English tutor. What shall we talk about today?"
        }
        
        welcome_translations = {
            "Bengali": f"Welcome {profile['name']}! I am Bolo, your Bengali tutor. What shall we talk about today?",
            "Tamil": f"Welcome {profile['name']}! I am Bolo, your Tamil tutor. What shall we talk about today?",
            "Hindi": f"Welcome {profile['name']}! I am Bolo, your Hindi tutor. What shall we talk about today?",
            "Telugu": f"Welcome {profile['name']}! I am Bolo, your Telugu tutor. What shall we talk about today?",
            "Marathi": f"Welcome {profile['name']}! I am Bolo, your Marathi tutor. What shall we talk about today?",
            "Kannada": f"Welcome {profile['name']}! I am Bolo, your Kannada tutor. What shall we talk about today?",
            "Spanish": f"Welcome {profile['name']}! I am Bolo, your Spanish tutor. What shall we talk about today?",
            "French": f"Welcome {profile['name']}! I am Bolo, your French tutor. What shall we talk about today?",
            "German": f"Welcome {profile['name']}! I am Bolo, your German tutor. What shall we talk about today?",
            "English": f"Welcome {profile['name']}! I am Bolo, your English tutor. What shall we talk about today?"
        }
        
        msg = welcome_msgs.get(new_language, f"Hello {profile['name']}!")
        trans = welcome_translations.get(new_language, "Welcome!")
        
        add_conversation_message("tutor", msg, translation=trans, feedback="Starting a fresh language journey!")
        
        return jsonify({
            "success": True, 
            "language": new_language,
            "welcome_message": msg,
            "welcome_translation": trans
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/peer-chat', methods=['POST'])
def peer_chat():
    try:
        data = request.json
        user_message = data.get('message', '')
        target_language = data.get('language', 'Bengali')
        peer_name = data.get('peer_name', 'Sophie')
        peer_level = data.get('peer_level', 'Intermediate')
        peer_country = data.get('peer_country', 'France')
        
        profile = get_user_profile()
        user_name = profile['name'] if profile else 'Learner'
        user_level = profile['level'] if profile else 'Beginner'
        api_key = profile['api_key'] if (profile and profile['api_key']) else os.environ.get('GEMINI_API_KEY')
        
        # Define mock responses mapping for reuse in fallback
        mock_responses = {
            "French": {
                "reply": f"Salut {user_name}! C'est super. J'apprends aussi le français!",
                "translation": f"Hi {user_name}! That's great. I am also learning French!"
            },
            "Spanish": {
                "reply": f"¡Hola {user_name}! Qué bien. Yo también estoy estudiando español.",
                "translation": f"Hi {user_name}! That's cool. I am also studying Spanish."
            },
            "German": {
                "reply": f"Hallo {user_name}! Prima. Ich lerne auch Deutsch.",
                "translation": f"Hello {user_name}! Great. I am also learning German."
            },
            "Hindi": {
                "reply": f"नमस्ते {user_name}! बहुत अच्छा लगा। मैं भी हिंदी सीख रहा हूँ।",
                "translation": f"Namaste {user_name}! Nice to meet you. I am also learning Hindi."
            },
            "Bengali": {
                "reply": f"নমস্কার {user_name}! খুব ভালো লাগলো। আমি বাংলা শিখছি।",
                "translation": f"Hello {user_name}! Nice to meet you. I am learning Bengali."
            },
            "Tamil": {
                "reply": f"வணக்கம் {user_name}! மிக்க மகிழ்ச்சி. நானும் தமிழ் கற்கிறேன்.",
                "translation": f"Hello {user_name}! Very happy. I am also learning Tamil."
            },
            "Telugu": {
                "reply": f"నమస్కారం {user_name}! చాలా సంతోషం. నేను కూడా తెలుగు నేర్చుకుంటున్నాను.",
                "translation": f"Namaste {user_name}! Very happy. I am also learning Telugu."
            },
            "Marathi": {
                "reply": f"नमस्कार {user_name}! खूप छान वाटले. मी पण मराठी शिकत आहे.",
                "translation": f"Namaste {user_name}! Great to meet you. I am also learning Marathi."
            },
            "Kannada": {
                "reply": f"ನಮಸ್ಕಾರ {user_name}! ತುಂಬಾ ಸಂತೋಷ. ನಾನು ಕೂಡ ಕನ್ನಡ ಕಲಿಯುತ್ತಿದ್ದೇನೆ.",
                "translation": f"Namaste {user_name}! Very happy. I am also learning Kannada."
            }
        }

        # If API key is not present or invalid, use a friendly mock responder
        if not api_key or api_key == "api_key_test" or api_key.startswith("***") or len(api_key) < 5:
            res = mock_responses.get(target_language, {
                "reply": f"Hello {user_name}! I am learning too.",
                "translation": "Hello! I am learning too."
            })
            return jsonify({
                "success": True,
                "peer_name": peer_name,
                "reply": res["reply"],
                "translation": res["translation"]
            })
            
        try:
            # Construct dynamic Gemini prompt
            system_instruction = (
                f"You are simulating a peer student in a language learning group chat. "
                f"Your character name is '{peer_name}', you are from '{peer_country}' and your proficiency in '{target_language}' is '{peer_level}'. "
                f"The user is '{user_name}' (Level: {user_level}). "
                f"You must reply to the user's message: '{user_message}' in character. "
                f"Your response MUST be appropriate for a '{peer_level}' learner: use simple phrases, keep it brief (1-2 sentences), and sound like a friendly student peer conversing in a group. "
                f"You MUST provide your target language response and a direct English translation. "
                f"Respond strictly in JSON with fields 'reply' and 'translation'."
            )
            
            prompt = (
                f"Group Chat context:\n"
                f"User '{user_name}' said: '{user_message}'\n\n"
                f"Respond as peer '{peer_name}' ({peer_level} proficiency in {target_language}). Output JSON."
            )
            
            response_schema = {
                "type": "OBJECT",
                "properties": {
                    "reply": {"type": "STRING", "description": f"Friendly group chat reply in {target_language} matching peer level {peer_level}"},
                    "translation": {"type": "STRING", "description": "English translation of the reply"}
                },
                "required": ["reply", "translation"]
            }
            
            response_text = call_gemini(
                prompt=prompt,
                api_key=api_key,
                system_instruction=system_instruction,
                response_schema=response_schema
            )
            
            result = json.loads(response_text)
            return jsonify({
                "success": True,
                "peer_name": peer_name,
                "reply": result.get("reply", ""),
                "translation": result.get("translation", "")
            })
        except Exception as gemini_err:
            print("Gemini API call failed, falling back to mock response:", gemini_err)
            res = mock_responses.get(target_language, {
                "reply": f"Hello {user_name}! I am learning too.",
                "translation": "Hello! I am learning too."
            })
            return jsonify({
                "success": True,
                "peer_name": peer_name,
                "reply": res["reply"],
                "translation": res["translation"]
            })
            
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/profile', methods=['GET'])
def get_profile():
    try:
        profile = get_user_profile()
        if profile:
            # Mask API Key for security
            if profile.get('api_key'):
                profile['api_key'] = profile['api_key'][:4] + "..." + profile['api_key'][-4:] if len(profile['api_key']) > 8 else "***"
            return jsonify({"success": True, "profile": profile})
        return jsonify({"success": True, "profile": None})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/chat', methods=['POST'])
def chat():
    try:
        data = request.json or {}
        user_message = data.get('message')
        pronunciation_context = data.get('pronunciation_context') # e.g. details from speech confidence
        scenario = data.get('scenario') # roleplay scenario
        
        if not user_message:
            return jsonify({"success": False, "error": "Message is required"}), 400
            
        profile = get_user_profile()
        if not profile:
            return jsonify({"success": False, "error": "User profile not found. Please onboard first."}), 400
            
        api_key = get_api_key_or_env()
        if not api_key:
            return jsonify({"success": False, "error": "Gemini API Key is not configured. Please supply it in Onboarding or Settings."}), 400
            
        target_language = profile['target_language']
        proficiency_level = profile['level']
        
        # Retrieve history
        history = get_conversations(limit=20)
        
        # Save user message to database
        add_conversation_message(sender='user', text=user_message)
        
        # Run agent orchestrator
        orchestrator = OrchestratorAgent(api_key)
        result = orchestrator.process_turn(
            user_message=user_message,
            history=history,
            target_language=target_language,
            proficiency_level=proficiency_level,
            pronunciation_context=pronunciation_context,
            scenario=scenario
        )
        
        if result.get('success'):
            tutor_reply = result['tutor_reply']
            evaluation = result['evaluation']
            
            # Award +5 XP for active conversation turn
            update_user_xp_and_streak(5)
            
            # Save tutor's response to database
            add_conversation_message(
                sender='tutor',
                text=tutor_reply['reply_target_language'],
                translation=tutor_reply['reply_english_translation'],
                pronunciation_score=pronunciation_context.get('confidence') * 100 if pronunciation_context else None,
                grammar_score=100 if evaluation['is_correct'] else 50,
                correction=evaluation['suggested_correction'] if not evaluation['is_correct'] else None,
                feedback=evaluation['feedback']
            )
            
            # Fetch updated weak spots
            weak_spots = get_weak_spots()
            
            return jsonify({
                "success": True,
                "tutor_reply": tutor_reply,
                "evaluation": evaluation,
                "logs": result['logs'],
                "weak_spots": weak_spots
            })
        else:
            return jsonify({
                "success": False,
                "error": result.get('error', 'Unknown agent error'),
                "logs": result.get('logs', [])
            }), 500
            
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/quiz-questions', methods=['GET'])
def get_quiz_questions():
    try:
        profile = get_user_profile()
        if not profile:
            return jsonify({"success": False, "error": "User profile not found"}), 400
            
        target_language = profile['target_language']
        proficiency_level = profile['level']
        weak_spots = get_weak_spots()
        
        # Define base questions bank for each language
        # Each question object has: question, options (list of 4), correctIndex (0-3), explanation
        QUESTIONS_BANK = {
            "Bengali": [
                {
                    "question": "Which verb form pairs with the first-person pronoun 'আমি' (I)?",
                    "options": ["আছি (achi)", "আছেন (achen)", "আছে (ache)", "আছো (acho)"],
                    "correctIndex": 0,
                    "explanation": "In Bengali, the first-person copula conjugation is 'আছি' (achi). 'আছেন' (achen) is respectful third-person, 'আছে' (ache) is neutral third-person, and 'আছো' (acho) is informal second-person."
                },
                {
                    "question": "What is the translation of 'Thank you' in Bengali?",
                    "options": ["ধন্যবাদ (Dhonnobad)", "নমস্কার (Nomoskar)", "স্বাগতম (Swagotom)", "ভালো (Bhalo)"],
                    "correctIndex": 0,
                    "explanation": "ধন্যবাদ (Dhonnobad) is the standard word for 'Thank you' in Bengali."
                },
                {
                    "question": "How do you ask 'How are you?' politely in Bengali?",
                    "options": ["কেমন আছেন? (Kemon achen?)", "তুমি কেমন আছো? (Tumi kemon acho?)", "ভালো আছি (Bhalo achi)", "কেমন আছিস? (Kemon achis?)"],
                    "correctIndex": 0,
                    "explanation": "'কেমন আছেন?' (Kemon achen?) is the polite/formal way to ask how someone is. 'তুমি কেমন আছো?' (Tumi kemon acho?) is informal, and 'কেমন আছিস?' (Kemon achis?) is very informal."
                },
                {
                    "question": "What does the word 'ব্যাকরণ' (byakoron) translate to in English?",
                    "options": ["Grammar", "Vocabulary", "Pronunciation", "Language"],
                    "correctIndex": 0,
                    "explanation": "'ব্যাকরণ' (byakoron) translates directly to 'Grammar'."
                },
                {
                    "question": "Which word means 'conversation' or 'chatting session' in Bengali culture?",
                    "options": ["আড্ডা (Adda)", "কাজ (Kaj)", "খেला (Khela)", "বই (Boi)"],
                    "correctIndex": 0,
                    "explanation": "'আড্ডা' (Adda) is a unique Bengali term for a casual chat or informal gathering."
                }
            ],
            "Tamil": [
                {
                    "question": "Which auxiliary ending matches the first-person singular pronoun 'நான்' (I)?",
                    "options": ["-இருக்கேன் (-irukken)", "-இருக்காங்க (-irukkanga)", "-இருக்கீங்க (-irukkinga)", "-இருக்கார் (-irukkar)"],
                    "correctIndex": 0,
                    "explanation": "In Tamil, the first-person singular suffix is '-இருக்கேன்' (-irukken). The suffix '-இருக்காங்க' is plural/polite third-person, and '-இருக்கீங்க' is polite second-person."
                },
                {
                    "question": "What is the Tamil word for 'Thank you'?",
                    "options": ["நன்றி (Nandri)", "வணக்கம் (Vanakkam)", "மகிழ்ச்சி (Magizhchi)", "உணவு (Unavu)"],
                    "correctIndex": 0,
                    "explanation": "நன்றி (Nandri) is the Tamil word for 'Thank you'."
                },
                {
                    "question": "How do you say 'How are you?' politely in Tamil?",
                    "options": ["எப்படி இருக்கீங்க? (Eppadi irukkinga?)", "எப்படி இருக்கே? (Eppadi irukke?)", "நல்லা இருக்கேன் (Nalla irukken)", "உணவு என்ன? (Unavu enna?)"],
                    "correctIndex": 0,
                    "explanation": "'எப்படி இருக்கீங்க?' (Eppadi irukkinga?) is the polite and standard way to ask 'How are you?'."
                },
                {
                    "question": "What does the word 'பயணம்' (payanam) mean?",
                    "options": ["Travel / Journey", "Food", "Happiness", "Language"],
                    "correctIndex": 0,
                    "explanation": "'பயணம்' (payanam) translates to travel, trip, or journey."
                },
                {
                    "question": "What does the Tamil word 'உணவு' (unavu) mean?",
                    "options": ["Food", "Book", "House", "Friend"],
                    "correctIndex": 0,
                    "explanation": "'உணவு' (unavu) means food in Tamil."
                }
            ],
            "Hindi": [
                {
                    "question": "Which auxiliary verb pairs with 'मैं' (I) in the present tense?",
                    "options": ["हूँ (hoon)", "है (hai)", "हैं (hain)", "हो (ho)"],
                    "correctIndex": 0,
                    "explanation": "In present tense Hindi, 'मैं' (I) always conjugates with the auxiliary 'हूँ' (hoon). 'है' (hai) is for singular third person, 'हैं' (hain) for plural/formal third person, and 'हो' (ho) for second person."
                },
                {
                    "question": "What does 'सुनकर' (sunkar) translate to in English?",
                    "options": ["Having heard", "Having seen", "Having spoken", "Having written"],
                    "correctIndex": 0,
                    "explanation": "'सुनकर' (sunkar) means 'having heard' (derived from the verb sunna, to hear)."
                },
                {
                    "question": "What is the standard formal translation of 'Thank you' in Hindi?",
                    "options": ["धन्यवाद (Dhanyavaad)", "नमस्ते (Namaste)", "शुक्रिया (Shukriya)", "सुप्रभात (Suprabhaat)"],
                    "correctIndex": 0,
                    "explanation": "धन्यवाद (Dhanyavaad) is the formal Hindi word for 'Thank you'. 'शुक्रिया' is also commonly used but has Urdu roots."
                },
                {
                    "question": "Translate the sentence: 'Aap kaise hain?'",
                    "options": ["How are you? (Formal)", "What is your name?", "I am fine.", "Where are you going?"],
                    "correctIndex": 0,
                    "explanation": "'आप कैसे हैं?' (Aap kaise hain?) means 'How are you?' in a polite/formal context."
                },
                {
                    "question": "What does 'बहुत अच्छा लगा' (Bahut achha laga) mean?",
                    "options": ["Glad to hear / felt very good", "Felt very bad", "Goodbye", "Excuse me"],
                    "correctIndex": 0,
                    "explanation": "'बहुत अच्छा लगा' means 'felt very good' or 'glad to hear'."
                }
            ],
            "Telugu": [
                {
                    "question": "Which auxiliary verb matches with 'నేను' (I) in Telugu?",
                    "options": ["ఉన్నాను (unnanu)", "ఉంది (undi)", "ఉన్నారు (unnaru)", "ఉన్నావు (unnavu)"],
                    "correctIndex": 0,
                    "explanation": "In Telugu, 'నేను' (Nenu) pairs with 'ఉన్నాను' (unnanu). 'ఉంది' (undi) is third-person singular feminine/neuter."
                },
                {
                    "question": "What does 'సంతోషం' (santhosham) mean?",
                    "options": ["Happiness", "Sadness", "Anger", "Surprise"],
                    "correctIndex": 0,
                    "explanation": "'సంతోషం' (santhosham) means happiness or joy in Telugu."
                },
                {
                    "question": "What is the Telugu word for 'Thank you'?",
                    "options": ["ధన్యవాదాలు (Dhanyavadalu)", "నమస్కారం (Namaskaram)", "స్వాగతం (Swagatam)", "సంతోషం (Santhosham)"],
                    "correctIndex": 0,
                    "explanation": "ధన్యవాదాలు (Dhanyavadalu) is the Telugu word for 'Thank you'."
                },
                {
                    "question": "Translate: 'Meeru ela unnaru?'",
                    "options": ["How are you?", "What is your name?", "I am fine.", "Where is the library?"],
                    "correctIndex": 0,
                    "explanation": "'మీరు ఎలా ఉన్నారు?' (Meeru ela unnaru?) is the Telugu phrase for 'How are you?'."
                },
                {
                    "question": "What does the word 'విషయం' (vishayam) mean?",
                    "options": ["Topic / Matter", "Food", "Vehicle", "Water"],
                    "correctIndex": 0,
                    "explanation": "'విషయం' (vishayam) means topic, subject, or matter."
                }
            ],
            "Marathi": [
                {
                    "question": "Which copula verb pairs with the first-person singular pronoun 'मी' (I) in Marathi?",
                    "options": ["आहे (ahe)", "आहेत (ahet)", "आहेस (ahes)", "आहोत (ahot)"],
                    "correctIndex": 0,
                    "explanation": "In Marathi, 'मी' (Mi) pairs with 'आहे' (ahe). 'आहेत' (ahet) is for plural/formal third person, 'आहेस' (ahes) is for informal second person, and 'आहोत' (ahot) is for first-person plural."
                },
                {
                    "question": "What is the Marathi translation of 'Thank you'?",
                    "options": ["धन्यवाद (Dhanyavaad)", "नमस्कार (Namaskar)", "स्वागत (Swagat)", "छान (Chhan)"],
                    "correctIndex": 0,
                    "explanation": "धन्यवाद (Dhanyavaad) is the Marathi term for 'Thank you'."
                },
                {
                    "question": "What does the Marathi word 'छान' (chhan) mean?",
                    "options": ["Nice / Good", "Bad", "Angry", "Big"],
                    "correctIndex": 0,
                    "explanation": "'छान' (chhan) means nice, pleasant, or good."
                },
                {
                    "question": "Translate: 'Tumhi kase ahat?'",
                    "options": ["How are you? (Polite)", "Who are you?", "Where do you live?", "What do you do?"],
                    "correctIndex": 0,
                    "explanation": "'तुम्ही कसे आहात?' (Tumhi kase ahat?) translates to 'How are you?' in polite/plural Marathi."
                },
                {
                    "question": "What does 'शिकायला आवडेल' (shikayla aavdel) mean?",
                    "options": ["Would like to learn", "Would like to play", "Would like to eat", "Would like to read"],
                    "correctIndex": 0,
                    "explanation": "'शिकायला आवडेल' (shikayla aavdel) means 'would like to learn' in Marathi."
                }
            ],
            "Kannada": [
                {
                    "question": "Which verb suffix goes with the first-person pronoun 'ನಾನು' (I) in Kannada?",
                    "options": ["-ಇದ್ದೇನೆ (-iddene)", "-ಇದ್ದಾರೆ (-iddare)", "-ಇದ್ದೀಯ (-iddiya)", "-ಇದ್ದೇವೆ (-iddeve)"],
                    "correctIndex": 0,
                    "explanation": "In Kannada, the first-person singular suffix is '-ಇದ್ದೇನೆ' (-iddene). The suffix '-ಇದ್ದಾರೆ' is plural/respectful third-person, and '-ಇದ್ದೇವೆ' is first-person plural."
                },
                {
                    "question": "What is the Kannada word for 'Thank you'?",
                    "options": ["ಧನ್ಯವಾದಗಳು (Dhanyavadagalu)", "ನಮಸ್ಕಾರ (Namaskara)", "ಸ್ವಾಗತ (Swagata)", "ಸಂತೋಷ (Santhosha)"],
                    "correctIndex": 0,
                    "explanation": "ಧನ್ಯವಾದಗಳು (Dhanyavadagalu) is the Kannada word for 'Thank you'."
                },
                {
                    "question": "What does the Kannada word 'ತುಂಬಾ' (tumba) mean?",
                    "options": ["Very / Much", "Little", "Fast", "Slow"],
                    "correctIndex": 0,
                    "explanation": "'ತುಂಬಾ' (tumba) means very or much in Kannada."
                },
                {
                    "question": "Translate: 'Neevu hegiddiri?'",
                    "options": ["How are you?", "What is your name?", "I am fine.", "Good morning."],
                    "correctIndex": 0,
                    "explanation": "'ನೀವು ಹೇಗಿದ್ದೀರಿ?' (Neevu hegiddiri?) is the Kannada phrase for 'How are you?'."
                },
                {
                    "question": "What does the word 'ಮಾತನಾಡೋಣ' (maatnadoana) translate to?",
                    "options": ["Let's speak", "Let's play", "Let's read", "Let's write"],
                    "correctIndex": 0,
                    "explanation": "'ಮಾತನಾಡೋಣ' (maatnadoana) means 'let's speak' or 'let's talk'."
                }
            ],
            "Spanish": [
                {
                    "question": "Which conjugation of 'estar' pairs with the first-person singular pronoun 'Yo' (I)?",
                    "options": ["estoy", "estás", "está", "estamos"],
                    "correctIndex": 0,
                    "explanation": "In Spanish, the first-person singular present conjugation of 'estar' (to be) is 'estoy'. 'estás' is second-person informal, 'está' is third-person, and 'estamos' is first-person plural."
                },
                {
                    "question": "What is the correct Spanish translation of 'Thank you very much'?",
                    "options": ["Muchas gracias", "De nada", "Por favor", "Hola"],
                    "correctIndex": 0,
                    "explanation": "'Muchas gracias' means 'Thank you very much'. 'De nada' means 'You are welcome'."
                },
                {
                    "question": "How do you informally ask 'How are you?' in Spanish?",
                    "options": ["¿Cómo estás?", "Yo estoy bien", "¿Cómo se llama?", "Buenos días"],
                    "correctIndex": 0,
                    "explanation": "'¿Cómo estás?' is the standard informal way to ask 'How are you?' in Spanish."
                },
                {
                    "question": "What is the difference between 'ser' and 'estar' in Spanish?",
                    "options": ["'ser' is for permanent/inherent traits, 'estar' is for temporary states/locations", "'estar' is for permanent, 'ser' is for temporary", "They are completely interchangeable", "There is no difference"],
                    "correctIndex": 0,
                    "explanation": "'ser' is used for permanent characteristics (identity, origin, profession) while 'estar' is used for temporary conditions (emotions, health, locations)."
                },
                {
                    "question": "What does the Spanish word 'viajes' mean?",
                    "options": ["Travels / Trips", "Foods", "Hobbies", "Drinks"],
                    "correctIndex": 0,
                    "explanation": "'viajes' translates to travels, trips, or journeys."
                }
            ],
            "French": [
                {
                    "question": "Which present tense conjugation of 'être' (to be) pairs with the pronoun 'Je' (I)?",
                    "options": ["suis", "es", "est", "sommes"],
                    "correctIndex": 0,
                    "explanation": "In French, 'Je' (I) conjugates with 'suis' (am). 'es' is second-person singular (tu es), and 'est' is third-person singular (il/elle est)."
                },
                {
                    "question": "What is the correct French translation of 'Thank you very much'?",
                    "options": ["Merci beaucoup", "De rien", "S'il vous plaît", "Bonjour"],
                    "correctIndex": 0,
                    "explanation": "'Merci beaucoup' means 'Thank you very much'. 'De rien' means 'You are welcome'."
                },
                {
                    "question": "What does the French greeting 'Comment ça va ?' mean?",
                    "options": ["How is it going?", "What is your name?", "I am tired.", "Goodbye."],
                    "correctIndex": 0,
                    "explanation": "'Comment ça va ?' is a common casual greeting translating to 'How is it going?' or 'How are you?'."
                },
                {
                    "question": "What does the French word 'loisirs' mean?",
                    "options": ["Hobbies / Leisure activities", "Meals / Food", "Journeys", "Books"],
                    "correctIndex": 0,
                    "explanation": "'loisirs' translates to hobbies, leisure activities, or free-time interests."
                },
                {
                    "question": "How do you conjugate 'être' for 'tu' (you singular)?",
                    "options": ["es", "suis", "est", "êtes"],
                    "correctIndex": 0,
                    "explanation": "The conjugation of 'être' for 'tu' is 'es' (tu es)."
                }
            ],
            "German": [
                {
                    "question": "Which present tense conjugation of 'sein' (to be) pairs with 'Ich' (I)?",
                    "options": ["bin", "bist", "ist", "sind"],
                    "correctIndex": 0,
                    "explanation": "In German, 'Ich' (I) pairs with the auxiliary 'bin' (am). 'bist' is second-person singular (du bist), and 'ist' is third-person singular (er/sie/es ist)."
                },
                {
                    "question": "What does the German greeting 'Wie geht es dir?' mean?",
                    "options": ["How are you?", "What is your name?", "I am tired.", "Good morning."],
                    "correctIndex": 0,
                    "explanation": "'Wie geht es dir?' is the standard informal German question for 'How are you?'."
                },
                {
                    "question": "What does the German word 'Reisen' mean?",
                    "options": ["Travels / Travelling", "Cooking / Eating", "Writing / Reading", "Speaking"],
                    "correctIndex": 0,
                    "explanation": "'Reisen' means travels or travelling."
                },
                {
                    "question": "How do you say 'Thank you very much' in German?",
                    "options": ["Vielen Dank", "Bitte sehr", "Guten Tag", "Es tut mir leid"],
                    "correctIndex": 0,
                    "explanation": "'Vielen Dank' is the standard German expression for 'Thank you very much'."
                },
                {
                    "question": "Which word translates to 'tired' in German?",
                    "options": ["müde", "froh", "schön", "groß"],
                    "correctIndex": 0,
                    "explanation": "'müde' means tired. 'froh' means happy, 'schön' means beautiful, and 'groß' means tall/big."
                }
            ],
            "English": [
                {
                    "question": "Which present tense conjugation of the verb 'to be' pairs with the pronoun 'I'?",
                    "options": ["am", "are", "is", "were"],
                    "correctIndex": 0,
                    "explanation": "In English, the first-person singular present conjugation of the verb 'to be' is 'am' (I am)."
                },
                {
                    "question": "What is the correct English translation of the greeting 'Hola' from Spanish?",
                    "options": ["Hello", "Goodbye", "Please", "Thank you"],
                    "correctIndex": 0,
                    "explanation": "'Hola' in Spanish translates to 'Hello' in English."
                },
                {
                    "question": "Which of these is a standard indefinite article in English used before a vowel sound?",
                    "options": ["an", "a", "the", "some"],
                    "correctIndex": 0,
                    "explanation": "'an' is used as an indefinite article before words starting with a vowel sound (e.g., an apple)."
                },
                {
                    "question": "What does the English word 'journey' mean?",
                    "options": ["Travels / Trips", "Foods / Meals", "Hobbies / Games", "Houses / Buildings"],
                    "correctIndex": 0,
                    "explanation": "'journey' means travels, trips, or the act of traveling from one place to another."
                },
                {
                    "question": "How do you conjugate 'to be' for the pronoun 'he'?",
                    "options": ["is", "am", "are", "be"],
                    "correctIndex": 0,
                    "explanation": "The third-person singular present conjugation of the verb 'to be' is 'is' (he is)."
                }
            ]
        }
        
        # Get questions for the active language, fallback to Spanish
        lang_questions = QUESTIONS_BANK.get(target_language, QUESTIONS_BANK["Spanish"])
        
        user_weak_spots = [ws['item'] for ws in weak_spots]
        
        has_relevant_weak_spot = False
        adapted_question_indices = []
        
        for idx, q in enumerate(lang_questions):
            for ws_item in user_weak_spots:
                pronoun = ws_item.split()[0] if len(ws_item.split()) > 0 else ""
                if pronoun and (pronoun in q["question"] or pronoun in q["explanation"] or pronoun in q["options"][0]):
                    has_relevant_weak_spot = True
                    adapted_question_indices.append(idx)
                    break
                    
        response_questions = []
        for idx, q in enumerate(lang_questions[:5]):
            q_copy = q.copy()
            q_copy["adapted"] = idx in adapted_question_indices
            response_questions.append(q_copy)
            
        return jsonify({
            "success": True,
            "language": target_language,
            "level": proficiency_level,
            "has_weak_spots": len(user_weak_spots) > 0,
            "adapted_count": len(adapted_question_indices),
            "questions": response_questions
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/dashboard-data', methods=['GET'])
def get_dashboard_data():
    try:
        profile = get_user_profile()
        if not profile:
            return jsonify({"success": True, "onboarded": False})
            
        # Mask API Key
        if profile.get('api_key'):
            profile['api_key'] = profile['api_key'][:4] + "..." + profile['api_key'][-4:] if len(profile['api_key']) > 8 else "***"
            
        conversations = get_conversations(limit=40)
        weak_spots = get_weak_spots(limit=30)
        
        return jsonify({
            "success": True,
            "onboarded": True,
            "profile": profile,
            "conversations": conversations,
            "weak_spots": weak_spots
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/practice-pronunciation', methods=['POST'])
def practice_pronunciation():
    try:
        data = request.json or {}
        expected = data.get('expected')
        actual = data.get('actual')
        
        if not expected or not actual:
            return jsonify({"success": False, "error": "Expected and actual texts are required"}), 400
            
        # Normalization and alignment function
        def align_words(expected_str, actual_str):
            def normalize(s):
                puncts = '.,?!;:"()[]{}।-\'’'
                for p in puncts:
                    s = s.replace(p, ' ')
                return [w for w in s.strip().lower().split() if w]
                
            expected_words = normalize(expected_str)
            actual_words = normalize(actual_str)
            
            alignment = []
            actual_idx = 0
            correct_count = 0
            
            for e_word in expected_words:
                matched = False
                for offset in range(min(4, len(actual_words) - actual_idx)):
                    a_word = actual_words[actual_idx + offset]
                    if e_word == a_word:
                        actual_idx += offset + 1
                        matched = True
                        correct_count += 1
                        break
                
                if matched:
                    alignment.append({"word": e_word, "status": "correct"})
                else:
                    alignment.append({"word": e_word, "status": "incorrect"})
                    
            score = int((correct_count / len(expected_words)) * 100) if expected_words else 0
            return score, alignment

        score, alignment = align_words(expected, actual)
        
        # If score is below 80, create or update a pronunciation weak spot
        if score < 80:
            upsert_weak_spot(
                category='pronunciation',
                item=expected,
                details=f"Pronounced as '{actual}' (Score: {score}%)",
                count_delta=1,
                mastery_delta=-10
            )
        else:
            # Reward 10 XP for correct pronunciation
            update_user_xp_and_streak(10)
            
        return jsonify({
            "success": True,
            "score": score,
            "alignment": alignment,
            "weak_spots": get_weak_spots()
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/reset-profile', methods=['POST'])
def reset():
    try:
        reset_db()
        return jsonify({"success": True, "message": "Profile reset successfully."})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/update-xp', methods=['POST'])
def update_xp():
    try:
        data = request.json or {}
        xp_delta = data.get('xp_delta', 0)
        update_user_xp_and_streak(xp_delta)
        
        profile = get_user_profile()
        if profile and profile.get('api_key'):
            profile['api_key'] = profile['api_key'][:4] + "..." + profile['api_key'][-4:] if len(profile['api_key']) > 8 else "***"
            
        return jsonify({"success": True, "profile": profile})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == '__main__':
    # Try to load API key from .env file if it exists
    if os.path.exists('.env'):
        try:
            from dotenv import load_dotenv
            load_dotenv()
        except ImportError:
            pass
            
    print("Bolo Flask server is starting on http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
