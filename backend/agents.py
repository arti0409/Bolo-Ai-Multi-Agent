import json
import requests
import traceback
from datetime import datetime
from backend.database import save_agent_trace, get_weak_spots, upsert_weak_spot

# Helper function to query the Gemini API via REST
def call_gemini(prompt, api_key, system_instruction=None, response_schema=None):
    if not api_key:
        raise ValueError("Gemini API Key is not configured. Please add it in settings.")
        
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
    headers = {
        "Content-Type": "application/json"
    }
    
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ]
    }
    
    if system_instruction:
        payload["systemInstruction"] = {
            "parts": [
                {"text": system_instruction}
            ]
        }
        
    # Configure generation parameters
    generation_config = {
        "temperature": 0.3, # lower temperature for more structured, consistent tutor outputs
    }
    
    if response_schema:
        generation_config["responseMimeType"] = "application/json"
        generation_config["responseSchema"] = response_schema
        
    payload["generationConfig"] = generation_config
        
    response = requests.post(f"{url}?key={api_key}", headers=headers, json=payload)
    if response.status_code != 200:
        raise Exception(f"Gemini API Call Failed ({response.status_code}): {response.text}")
        
    response_data = response.json()
    try:
        text = response_data['candidates'][0]['content']['parts'][0]['text']
        return text
    except (KeyError, IndexError) as e:
        raise Exception(f"Failed to parse Gemini response: {e}. Raw response: {response.text}")


# --------------------------------------------------------------------------
# Offline / Mock Agent Engine
# --------------------------------------------------------------------------
def get_mock_evaluation(user_message, target_language, proficiency_level):
    msg_normalized = user_message.lower().strip()
    
    # Defaults
    is_correct = True
    feedback = "Good response! Your phrasing is natural and grammatically correct."
    highlighted_text = user_message
    suggested_correction = user_message
    detected_weak_spots = []

    # 1. Bengali
    if target_language == "Bengali":
        if any(err in msg_normalized for err in ["achem", "ache", "bhalo achem"]):
            is_correct = False
            feedback = "In Bengali, the first-person conjugation for 'to be' (I am) is 'আছি' (achi). 'আছেন' (achen) or 'আছে' (ache) are used for second/third person."
            highlighted_text = user_message.replace("achem", "<s>achem</s>").replace("ache", "<s>ache</s>")
            suggested_correction = "আমি ভালো আছি (Ami bhalo achi)"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "আমি with আছি conjugation",
                "details": "Conjugating first person pronoun 'ami' with verb 'achi'."
            }]
            
    # 2. Tamil
    elif target_language == "Tamil":
        if any(err in msg_normalized for err in ["irukkanga", "irukaanga", "irukkaanga"]):
            is_correct = False
            feedback = "In Tamil, the verb ending for first person singular (I am) is '-இருக்கேன்' (-irukken). The ending '-இருக்காங்க' (-irukkanga) is plural or polite third-person."
            highlighted_text = user_message.replace("irukkanga", "<s>irukkanga</s>")
            suggested_correction = "நான் நல்லா இருக்கேன் (Naan nalla irukken)"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "நான் with இருக்கேன் conjugation",
                "details": "Tamil first-person subject-verb agreement."
            }]
            
    # 3. Hindi
    elif target_language == "Hindi":
        if "jata hai" in msg_normalized or "jaata hai" in msg_normalized or "theek hai" in msg_normalized and "main" in msg_normalized:
            is_correct = False
            feedback = "In Hindi, the pronoun 'मैं' (I) always pairs with the auxiliary verb 'हूँ' (hoon) in present tense. 'है' (hai) is third-person singular."
            highlighted_text = user_message.replace("hai", "<s>hai</s>")
            suggested_correction = "मैं ठीक हूँ / मैं जाता हूँ (Main theek hoon / Main jata hoon)"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "मैं with हूँ conjugation",
                "details": "Hindi subject auxiliary pairing for first-person pronouns."
            }]
            
    # 4. Telugu
    elif target_language == "Telugu":
        if "undi" in msg_normalized or "nenu kshemamga undi" in msg_normalized:
            is_correct = False
            feedback = "In Telugu, the first-person singular pronoun 'నేను' (Nenu - I) pairs with the auxiliary 'ఉన్నాను' (unnanu). 'ఉంది' (undi) is for third-person feminine/neuter."
            highlighted_text = user_message.replace("undi", "<s>undi</s>")
            suggested_correction = "నేను క్షేమంగా ఉన్నాను (Nenu kshemamga unnanu)"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "నేను with ఉన్నాను conjugation",
                "details": "Telugu first-person auxiliary conjugation."
            }]
            
    # 5. Marathi
    elif target_language == "Marathi":
        if "ahet" in msg_normalized or "mi thik ahet" in msg_normalized:
            is_correct = False
            feedback = "In Marathi, first-person singular 'मी' (Mi - I) takes the auxiliary verb 'आहे' (ahe). 'आहेत' (ahet) is the third-person plural or formal."
            highlighted_text = user_message.replace("ahet", "<s>ahet</s>")
            suggested_correction = "मी ठीक आहे (Mi thik ahe)"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "मी with आहे conjugation",
                "details": "Marathi first-person copula conjugation."
            }]
            
    # 6. Kannada
    elif target_language == "Kannada":
        if "iddare" in msg_normalized or "nanu chennagiddare" in msg_normalized:
            is_correct = False
            feedback = "In Kannada, first-person singular 'ನಾನು' (Nanu - I) pairs with the ending '-ಇದ್ದೇನೆ' (-iddene). The suffix '-ಇದ್ದಾರೆ' (-iddare) is third-person plural."
            highlighted_text = user_message.replace("iddare", "<s>iddare</s>")
            suggested_correction = "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ (Nanu chennagiddene)"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "ನಾನು with ಇದ್ದೇನೆ conjugation",
                "details": "Kannada subject-verb suffix agreement."
            }]
            
    # 7. Spanish
    elif target_language == "Spanish":
        if "estar" in msg_normalized or "ser bien" in msg_normalized or "estoy buenos" in msg_normalized:
            is_correct = False
            feedback = "In Spanish, the first-person singular pronoun 'Yo' (I) conjugates with 'estoy' (from 'estar') for states or feelings. Do not use 'estar' in its infinitive form or 'ser'."
            highlighted_text = user_message.replace("estar", "<s>estar</s>").replace("ser", "<s>ser</s>").replace("buenos", "<s>buenos</s>")
            suggested_correction = "Yo estoy bien"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "Yo with estar/ser conjugation",
                "details": "Spanish first-person singular copula verb agreement."
            }]

    # 8. French
    elif target_language == "French":
        if "je es" in msg_normalized or "je suis beaucoup bien" in msg_normalized or "je être" in msg_normalized:
            is_correct = False
            feedback = "In French, the first-person pronoun 'Je' (I) pairs with the verb 'être' conjugated as 'suis' (I am). 'es' is for 'tu' (you singular)."
            highlighted_text = user_message.replace("es", "<s>es</s>").replace("être", "<s>être</s>")
            suggested_correction = "Je suis fatigué / Je suis content"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "Je with être conjugation",
                "details": "French subject-verb agreement for the verb être."
            }]

    # 9. German
    elif target_language == "German":
        if "ich bist" in msg_normalized or "ich sein" in msg_normalized:
            is_correct = False
            feedback = "In German, the first-person pronoun 'Ich' (I) conjugates with 'sein' as 'bin' (am). 'bist' is the conjugation for 'du' (you singular)."
            highlighted_text = user_message.replace("bist", "<s>bist</s>").replace("sein", "<s>sein</s>")
            suggested_correction = "Ich bin müde / Ich bin froh"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "Ich with sein conjugation",
                "details": "German subject-verb agreement for the verb sein."
            }]

    # 10. English
    elif target_language == "English":
        if "i is" in msg_normalized or "i are" in msg_normalized or "i be" in msg_normalized:
            is_correct = False
            feedback = "In English, the first-person pronoun 'I' pairs with the verb 'to be' conjugated as 'am'. 'is' is for third-person singular, and 'are' is for second-person/plural."
            highlighted_text = user_message.replace("is", "<s>is</s>").replace("are", "<s>are</s>").replace("be", "<s>be</s>")
            suggested_correction = "I am fine / I am well"
            detected_weak_spots = [{
                "category": "grammar",
                "item": "I with am conjugation",
                "details": "English subject-verb agreement for the verb to be."
            }]

    return {
        "is_correct": is_correct,
        "feedback": feedback,
        "highlighted_text": highlighted_text,
        "suggested_correction": suggested_correction,
        "detected_weak_spots": detected_weak_spots
    }


def get_mock_tutor_reply(user_message, target_language, proficiency_level, evaluation):
    # Default outputs based on language selection
    mock_replies = {
        "Bengali": {
            "reply_target_language": "চমৎকার! আপনি কি आज বাংলা ব্যাকরণ অনুশীলন করতে চান, নাকি আমরা সাধারণ আড্ডা দেবো?",
            "reply_english_translation": "Wonderful! Would you like to practice Bengali grammar today, or shall we just chat?",
            "learning_notes": "The word 'ব্যাকরণ' (byakoron) means grammar, and 'आড্ডা' (adda) is a popular Bengali word for casual conversation.",
            "pronunciation_target": "বাংলা ব্যাকরণ"
        },
        "Tamil": {
            "reply_target_language": "மிக்க மகிழ்ச்சி! இன்று நாம் எந்த தலைப்பில் பேசலாம்? உணவு அல்லது பயணம்?",
            "reply_english_translation": "Very glad! What topic shall we talk about today? Food or travel?",
            "learning_notes": "மகிழ்ச்சி (Magizhchi) means happiness/glad. உணவு (Unavu) means food. பயணம் (Payanam) means travel.",
            "pronunciation_target": "மிக்க மகிழ்ச்சி"
        },
        "Hindi": {
            "reply_target_language": "यह सुनकर बहुत अच्छा लगा! आज आप हिंदी में क्या सीखना चाहेंगे?",
            "reply_english_translation": "Glad to hear that! What would you like to learn in Hindi today?",
            "learning_notes": "लगा (laga) is the past tense form of 'lagna' (to feel/seem). 'सुनकर' (sunkar) means 'having heard'.",
            "pronunciation_target": "बहुत अच्छा लगा"
        },
        "Telugu": {
            "reply_target_language": "చాలా సంతోషం! ఈరోజు మనం తెలుగులో ఏ విషయం గురించి మాట్లాడుకుందాం?",
            "reply_english_translation": "Very happy! What topic shall we talk about in Telugu today?",
            "learning_notes": "సంతోషం (Santhosham) means happiness. విషయం (Vishayam) means topic/matter.",
            "pronunciation_target": "చాలా సంతోషం"
        },
        "Marathi": {
            "reply_target_language": "खूप छान! आज तुम्हाला मराठीत काय शिकायला आवडेल?",
            "reply_english_translation": "Very nice! What would you like to learn in Marathi today?",
            "learning_notes": "छान (chhan) means nice/good. शिकायला आवडेल (shikayla aavdel) means would like to learn.",
            "pronunciation_target": "खूप छान"
        },
        "Kannada": {
            "reply_target_language": "ತುಂಬಾ ಸಂತೋಷ! ಇಂದು ನಾವು ಕನ್ನಡದಲ್ಲಿ ಯಾವ ವಿಷಯದ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?",
            "reply_english_translation": "Very happy! Which topic shall we talk about in Kannada today?",
            "learning_notes": "ತುಂಬಾ (Tumba) means very/much. ಮಾತನಾಡೋಣ (Maatnadoana) means let's speak.",
            "pronunciation_target": "ತುಂಬಾ ಸಂತೋಷ"
        },
        "Spanish": {
            "reply_target_language": "¡Excelente! ¿De qué tema te gustaría hablar hoy? ¿Comida, pasatiempos o viajes?",
            "reply_english_translation": "Excellent! What topic would you like to talk about today? Food, hobbies or travel?",
            "learning_notes": "Pasatiempos means hobbies. Viajes means travel/trips.",
            "pronunciation_target": "¡Excelente!"
        },
        "French": {
            "reply_target_language": "Magnifique ! Quel sujet voudrais-tu aborder aujourd'hui ? La cuisine, les loisirs ou le voyage ?",
            "reply_english_translation": "Magnificent! What subject would you like to cover today? Cooking, hobbies or travel?",
            "learning_notes": "Loisirs means hobbies. Voyage means travel/trip.",
            "pronunciation_target": "Magnifique !"
        },
        "German": {
            "reply_target_language": "Wunderbar! Welches Thema möchtest du heute besprechen? Essen, Hobbys oder Reisen?",
            "reply_english_translation": "Wunderbar! Welches Thema möchtest du heute besprechen? Essen, Hobbys oder Reisen?",
            "learning_notes": "Essen means food. Reisen means travel.",
            "pronunciation_target": "Wunderbar!"
        },
        "English": {
            "reply_target_language": "Wonderful! What topic would you like to speak about today? Food, hobbies or travel?",
            "reply_english_translation": "Wonderful! What topic would you like to speak about today? Food, hobbies or travel?",
            "learning_notes": "Hobbies means activities done in free time. Travel means going on a trip.",
            "pronunciation_target": "Wonderful!"
        }
    }
    
    return mock_replies.get(
        target_language, 
        {
            "reply_target_language": f"Nice response. Let's continue practicing {target_language}!",
            "reply_english_translation": f"Nice response. Let's continue practicing {target_language}!",
            "learning_notes": "Keep practicing daily.",
            "pronunciation_target": target_language
        }
    )


# --------------------------------------------------------------------------
# Agent Classes
# --------------------------------------------------------------------------

# 1. Evaluation Agent
# Analyzes the user's sentence for grammar, spelling, and updates weak spots.
class EvaluationAgent:
    def __init__(self, api_key):
        self.api_key = api_key
        
    def evaluate(self, user_message, target_language, proficiency_level, pronunciation_context=None):
        thought = (
            f"Evaluating user input in {target_language} at {proficiency_level} level.\n"
            f"User input: '{user_message}'\n"
        )
        if pronunciation_context:
            thought += f"Pronunciation confidence and transcription metadata: {pronunciation_context}\n"
            
        system_instruction = (
            f"You are a helpful and expert linguistic evaluator for {target_language} learners. "
            "Your job is to analyze the learner's typed or spoken text and check for grammar, spelling, vocabulary, and phonetic mistakes.\n"
            "Guidelines:\n"
            "1. Evaluate based on the user's selected level: 'Beginner', 'Intermediate', or 'Advanced'. Be encouraging and lenient for beginners, but more precise for advanced learners.\n"
            "2. Identify any grammatical errors (e.g. incorrect verb conjugations, tense, gender markers, or postposition use).\n"
            "3. If pronunciation details are provided, incorporate them. (e.g. if the user tried to say a word and failed, or the spoken confidence score is very low).\n"
            "4. Output a structured JSON response identifying if the input is correct, providing constructive feedback (in English), a highlighted version of their text highlighting where the error is (using <s>mistake</s> tags), a corrected version, and a list of specific weak spots."
        )
        
        schema = {
            "type": "OBJECT",
            "properties": {
                "is_correct": {"type": "BOOLEAN"},
                "feedback": {"type": "STRING"},
                "highlighted_text": {"type": "STRING"},
                "suggested_correction": {"type": "STRING"},
                "detected_weak_spots": {
                    "type": "ARRAY",
                    "items": {
                        "type": "OBJECT",
                        "properties": {
                            "category": {
                                "type": "STRING", 
                                "enum": ["vocabulary", "grammar", "pronunciation"]
                            },
                            "item": {"type": "STRING"},
                            "details": {"type": "STRING"}
                        },
                        "required": ["category", "item", "details"]
                    }
                }
            },
            "required": ["is_correct", "feedback", "highlighted_text", "suggested_correction", "detected_weak_spots"]
        }
        
        prompt = (
            f"Evaluate this user turn:\n"
            f"Language: {target_language}\n"
            f"Level: {proficiency_level}\n"
            f"Message: {user_message}\n"
        )
        if pronunciation_context:
            prompt += f"Pronunciation Info: {pronunciation_context}\n"
            
        is_mock_run = False
        try:
            if not self.api_key or self.api_key == "MOCK":
                raise ValueError("API Key is blank/mock, executing mock path")
                
            response_text = call_gemini(
                prompt=prompt, 
                api_key=self.api_key, 
                system_instruction=system_instruction, 
                response_schema=schema
            )
            result = json.loads(response_text)
        except Exception as e:
            is_mock_run = True
            result = get_mock_evaluation(user_message, target_language, proficiency_level)
        
        save_agent_trace(
            agent_name="EvaluationAgent",
            thought=thought + f"Agent Reasoned: The user message was evaluated. (Mock Run: {is_mock_run}). Correct: {result.get('is_correct')}.",
            input_data={"message": user_message, "language": target_language, "level": proficiency_level, "pronunciation": pronunciation_context},
            output_data=result
        )
        
        return result

# 2. Memory Agent
# Manages the database storage for weak spots.
class MemoryAgent:
    def __init__(self):
        pass
        
    def retrieve_memory(self):
        thought = "Querying weak spots from database to build contextual memory for the Tutor Agent."
        spots = get_weak_spots(limit=10)
        
        save_agent_trace(
            agent_name="MemoryAgent",
            thought=thought,
            input_data="Query: recent active weak spots",
            output_data={"retrieved_weak_spots": spots}
        )
        return spots
        
    def update_memory(self, detected_weak_spots):
        thought = f"Updating user memory with {len(detected_weak_spots)} detected weak spots."
        saved_items = []
        for ws in detected_weak_spots:
            category = ws.get('category')
            item = ws.get('item')
            details = ws.get('details')
            if category and item:
                upsert_weak_spot(category=category, item=item, details=details, count_delta=1, mastery_delta=-15)
                saved_items.append(f"{category}:{item}")
                
        save_agent_trace(
            agent_name="MemoryAgent",
            thought=thought,
            input_data=detected_weak_spots,
            output_data={"status": "updated", "items": saved_items}
        )

    def mark_mastered(self, category, item):
        thought = f"Increasing mastery score for weak spot: {category}:{item}"
        upsert_weak_spot(category=category, item=item, details=None, count_delta=0, mastery_delta=20)
        save_agent_trace(
            agent_name="MemoryAgent",
            thought=thought,
            input_data={"category": category, "item": item},
            output_data={"status": "increased_mastery"}
        )

# 3. Tutor Agent
# Formulates the next turn in the conversation, taking into account the user's level and weak spots.
class TutorAgent:
    def __init__(self, api_key):
        self.api_key = api_key
        
    def generate_reply(self, user_message, history, target_language, proficiency_level, weak_spots, evaluation, scenario=None):
        thought = (
            f"Generating conversational reply in {target_language} ({proficiency_level}).\n"
            f"Scenario: {scenario or 'Casual Chat'}\n"
            f"Active Weak Spots for reviews: {[ws['item'] for ws in weak_spots]}\n"
            f"Evaluation of last turn: Correctness={evaluation.get('is_correct')}.\n"
        )
        
        system_instruction = (
            f"You are Bolo, a supportive, engaging and friendly AI tutor for {target_language}.\n"
            f"Your goal is to converse with the user naturally. Adjust your vocabulary, grammatical complexity, and response length to match the user's level: '{proficiency_level}'.\n"
            "- Beginner: Use short, simple sentences, common greetings, and slow/easy words. Add English translation support.\n"
            "- Intermediate: Use slightly longer sentences, introduce common idioms, and talk about everyday scenarios (e.g. food, work, travel, family).\n"
            "- Advanced: Converse fluently with rich vocabulary, complex grammatical structures, and cultural idioms.\n\n"
            "Core Tutor Rules:\n"
            "1. Always reply in the target language script (e.g. Bengali script for Bengali, Tamil script for Tamil, Devanagari script for Hindi).\n"
            "2. Integrate user weak spots into your responses when possible. For example, if a user has a weak spot in vocabulary (e.g., 'dokan' in Bengali or 'kadai' in Tamil, which means shop), write a sentence that uses that word so they see it in context, or prompt them to use it.\n"
            "3. If the user made a mistake in the last turn (as indicated in the evaluation), address it kindly and encourage them. Use a small teaching tip in your response.\n"
            "4. Keep the conversation interactive by asking a question at the end of your message to prompt the user to reply.\n"
            "5. Provide a separate English translation and a short learning tip (learning_notes) explaining key vocabulary or grammar.\n"
            "6. Optional Pronunciation Practice: If you think the user should practice pronouncing a specific word or phrase from your reply, put it in the 'pronunciation_target' field. Keep it short (1-5 words)."
        )

        if scenario and scenario != "Casual Chat":
            system_instruction += (
                f"\n\nCURRENT ROLEPLAY SCENARIO: You are roleplaying in the following scenario: '{scenario}'. "
                f"You must act as the character in this scenario (e.g. if the scenario is ordering food at a restaurant, you are the waiter/waitress; "
                f"if it is hotel check-in, you are the hotel receptionist; if it is buying tickets, you are the ticket agent; "
                f"if it is asking for directions, you are a helpful local passerby). "
                f"Maintain this persona at all times. Do not break character, and guide the user through the scenario step-by-step."
            )
        
        schema = {
            "type": "OBJECT",
            "properties": {
                "reply_target_language": {"type": "STRING"},
                "reply_english_translation": {"type": "STRING"},
                "learning_notes": {"type": "STRING"},
                "pronunciation_target": {"type": "STRING"}
            },
            "required": ["reply_target_language", "reply_english_translation", "learning_notes", "pronunciation_target"]
        }
        
        history_text = ""
        for h in history[-8:]:
            history_text += f"{h['sender'].capitalize()}: {h['text']}\n"
            
        weak_spots_text = ""
        if weak_spots:
            weak_spots_text = "User's current weak spots (prioritize testing/reviewing these):\n"
            for ws in weak_spots:
                weak_spots_text += f"- {ws['category'].upper()}: '{ws['item']}' (Mastery: {ws['mastery_score']}%, Details: {ws['details']})\n"
                
        prompt = (
            f"Here is the dialogue history:\n{history_text}"
            f"Current Weak Spots:\n{weak_spots_text}\n"
            f"Latest Evaluation of User:\n"
            f"- Correct: {evaluation.get('is_correct')}\n"
            f"- Correction: {evaluation.get('suggested_correction')}\n"
            f"- Evaluation Feedback: {evaluation.get('feedback')}\n\n"
            f"User's Message: {user_message}\n\n"
            "Generate your reply now, ensuring you structure it according to the requested schema. Make sure you end with a question that encourages them to respond."
        )
        
        is_mock_run = False
        try:
            if not self.api_key or self.api_key == "MOCK":
                raise ValueError("API Key is blank/mock, executing mock path")
                
            response_text = call_gemini(
                prompt=prompt,
                api_key=self.api_key,
                system_instruction=system_instruction,
                response_schema=schema
            )
            result = json.loads(response_text)
        except Exception as e:
            is_mock_run = True
            result = get_mock_tutor_reply(user_message, target_language, proficiency_level, evaluation)
        
        save_agent_trace(
            agent_name="TutorAgent",
            thought=thought + f"Agent Reasoned: Formulated reply in target script. (Mock Run: {is_mock_run}). Pronunciation practice prompt: '{result.get('pronunciation_target')}'",
            input_data={"message": user_message, "history_len": len(history), "weak_spots": weak_spots_text, "evaluation": evaluation},
            output_data=result
        )
        
        return result

# 4. Orchestrator Agent
# Manages the flow and coordinates between the Evaluation, Memory, and Tutor Agents.
class OrchestratorAgent:
    def __init__(self, api_key):
        self.api_key = api_key
        self.evaluator = EvaluationAgent(api_key)
        self.memory_mgr = MemoryAgent()
        self.tutor = TutorAgent(api_key)
        
    def process_turn(self, user_message, history, target_language, proficiency_level, pronunciation_context=None, scenario=None):
        logs = []
        
        def log_step(agent, message, data=None):
            timestamp = datetime.now().strftime("%H:%M:%S")
            logs.append({
                "time": timestamp,
                "agent": agent,
                "message": message,
                "data": data
            })
            
        try:
            log_step("Orchestrator", f"Received user turn in {target_language} ({proficiency_level}). Scenario: {scenario or 'Casual Chat'}. Starting processing pipeline.")
            
            # Step 2: Retrieve Weak Spots
            log_step("MemoryAgent", "Retrieving learner's active weak spots from database.")
            weak_spots = self.memory_mgr.retrieve_memory()
            log_step("MemoryAgent", f"Retrieved {len(weak_spots)} weak spots from memory.", {"weak_spots": weak_spots})
            
            # Step 3: Evaluate User Input
            log_step("EvaluationAgent", f"Analyzing user input for grammatical errors and phonetic accuracy.", {"input": user_message})
            evaluation = self.evaluator.evaluate(
                user_message=user_message,
                target_language=target_language,
                proficiency_level=proficiency_level,
                pronunciation_context=pronunciation_context
            )
            log_step("EvaluationAgent", f"Evaluation complete. Correctness: {evaluation.get('is_correct')}", evaluation)
            
            # Step 4: Update Memory
            if not evaluation.get("is_correct") and evaluation.get("detected_weak_spots"):
                log_step("MemoryAgent", "Updating database with new weak spots and decrementing mastery.")
                self.memory_mgr.update_memory(evaluation.get("detected_weak_spots"))
                weak_spots = self.memory_mgr.retrieve_memory()
            elif evaluation.get("is_correct"):
                for ws in weak_spots:
                    item_str = ws['item'].lower()
                    if item_str in user_message.lower():
                        log_step("MemoryAgent", f"Learner correctly used weak spot item '{ws['item']}'. Boosting mastery score.")
                        self.memory_mgr.mark_mastered(ws['category'], ws['item'])
                weak_spots = self.memory_mgr.retrieve_memory()
            
            # Step 5: Tutor Formulate Reply
            log_step("TutorAgent", f"Generating conversational response. Scenario: {scenario or 'Casual Chat'}. Incorporating active weak spots for practice.")
            tutor_reply = self.tutor.generate_reply(
                user_message=user_message,
                history=history,
                target_language=target_language,
                proficiency_level=proficiency_level,
                weak_spots=weak_spots,
                evaluation=evaluation,
                scenario=scenario
            )
            log_step("TutorAgent", "Tutor reply formulated successfully.", tutor_reply)
            
            log_step("Orchestrator", "Completed turn processing pipeline. Sending payload to client.")
            
            return {
                "tutor_reply": tutor_reply,
                "evaluation": evaluation,
                "logs": logs,
                "success": True
            }
            
        except Exception as e:
            error_details = traceback.format_exc()
            log_step("Orchestrator", f"FATAL ERROR during turn processing: {str(e)}", {"traceback": error_details})
            return {
                "success": False,
                "error": str(e),
                "logs": logs
            }
