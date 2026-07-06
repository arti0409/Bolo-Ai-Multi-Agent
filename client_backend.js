// ==========================================================================
// Bolo Client-Side Mock Backend
// Intercepts all /api/* fetch requests to run database & agents locally in JS.
// Supports multi-user Login/Signup, local storage databases, and local agent cascades.
// ==========================================================================

const originalFetch = window.fetch;

// --------------------------------------------------------------------------
// LOCAL DATABASE CONTROLLER (localStorage-backed)
// --------------------------------------------------------------------------
const LocalDB = {
    // Session helpers
    getActiveUser() {
        return localStorage.getItem('bolo_active_user') || null;
    },
    setActiveUser(username) {
        localStorage.setItem('bolo_active_user', username);
    },
    clearActiveUser() {
        localStorage.removeItem('bolo_active_user');
    },

    // User authentication database
    getUsers() {
        try {
            return JSON.parse(localStorage.getItem('bolo_users')) || {};
        } catch (e) {
            return {};
        }
    },
    saveUsers(users) {
        localStorage.setItem('bolo_users', JSON.stringify(users));
    },
    registerUser(username, password) {
        const users = this.getUsers();
        if (users[username]) {
            throw new Error("Username already exists.");
        }
        // Save simple base64 "hash" for demonstration security
        users[username] = btoa(password);
        this.saveUsers(users);
        
        // Initialize user database tables
        this.saveProfile(username, {
            name: '',
            target_language: 'Bengali',
            level: 'Beginner',
            api_key: '',
            streak_count: 1,
            last_activity_date: new Date().toISOString().split('T')[0],
            xp_score: 0,
            daily_xp_goal: 50
        });
        this.saveConversations(username, []);
        this.saveWeakSpots(username, []);
        this.saveAgentTraces(username, []);
    },
    validateUser(username, password) {
        const users = this.getUsers();
        if (!users[username]) return false;
        return users[username] === btoa(password);
    },

    // Profile table
    getProfile(username) {
        try {
            return JSON.parse(localStorage.getItem(`bolo_profile_${username}`)) || null;
        } catch (e) {
            return null;
        }
    },
    saveProfile(username, profile) {
        localStorage.setItem(`bolo_profile_${username}`, JSON.stringify(profile));
    },

    // Conversations table
    getConversations(username) {
        try {
            return JSON.parse(localStorage.getItem(`bolo_conversations_${username}`)) || [];
        } catch (e) {
            return [];
        }
    },
    saveConversations(username, conversations) {
        localStorage.setItem(`bolo_conversations_${username}`, JSON.stringify(conversations));
    },
    addConversation(username, message) {
        const conversations = this.getConversations(username);
        const newMsg = {
            id: conversations.length + 1,
            timestamp: new Date().toISOString(),
            ...message
        };
        conversations.push(newMsg);
        this.saveConversations(username, conversations);
        return newMsg.id;
    },

    // Weak Spots table
    getWeakSpots(username) {
        try {
            return JSON.parse(localStorage.getItem(`bolo_weak_spots_${username}`)) || [];
        } catch (e) {
            return [];
        }
    },
    saveWeakSpots(username, spots) {
        localStorage.setItem(`bolo_weak_spots_${username}`, JSON.stringify(spots));
    },
    upsertWeakSpot(username, { category, item, details, count_delta = 1, mastery_delta = -10 }) {
        const spots = this.getWeakSpots(username);
        const index = spots.findIndex(s => s.category === category && s.item === item);
        const now = new Date().toISOString();
        
        if (index !== -1) {
            const spot = spots[index];
            spot.review_count = (spot.review_count || 1) + count_delta;
            spot.mastery_score = Math.max(0, Math.min(100, (spot.mastery_score || 30) + mastery_delta));
            if (details) spot.details = details;
            spot.last_seen = now;
        } else {
            const initialMastery = Math.max(0, Math.min(100, 30 + mastery_delta));
            spots.push({
                id: spots.length + 1,
                category,
                item,
                details: details || '',
                review_count: count_delta,
                mastery_score: initialMastery,
                last_seen: now
            });
        }
        this.saveWeakSpots(username, spots);
    },

    // Agent Traces table
    getAgentTraces(username) {
        try {
            return JSON.parse(localStorage.getItem(`bolo_agent_traces_${username}`)) || [];
        } catch (e) {
            return [];
        }
    },
    saveAgentTraces(username, traces) {
        localStorage.setItem(`bolo_agent_traces_${username}`, JSON.stringify(traces));
    },
    addAgentTrace(username, trace) {
        const traces = this.getAgentTraces(username);
        traces.push({
            id: traces.length + 1,
            timestamp: new Date().toISOString(),
            ...trace
        });
        // Keep last 100 traces
        if (traces.length > 100) traces.shift();
        this.saveAgentTraces(username, traces);
    },

    updateXpAndStreak(username, xpDelta) {
        const profile = this.getProfile(username);
        if (!profile) return null;
        
        let currentStreak = profile.streak_count !== undefined ? profile.streak_count : 1;
        let lastDateStr = profile.last_activity_date || "";
        let currentXp = profile.xp_score !== undefined ? profile.xp_score : 0;
        
        const todayStr = new Date().toISOString().split('T')[0];
        let newStreak = currentStreak;
        
        if (lastDateStr) {
            try {
                const lastDate = new Date(lastDateStr);
                const today = new Date(todayStr);
                const diffTime = Math.abs(today - lastDate);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays === 1) {
                    newStreak = currentStreak + 1;
                } else if (diffDays > 1) {
                    newStreak = 1; // Streak reset
                }
            } catch (e) {
                newStreak = 1;
            }
        } else {
            newStreak = 1;
        }
        
        profile.streak_count = newStreak;
        profile.last_activity_date = todayStr;
        profile.xp_score = Math.max(0, currentXp + xpDelta);
        if (profile.daily_xp_goal === undefined) {
            profile.daily_xp_goal = 50;
        }
        
        this.saveProfile(username, profile);
        return profile;
    },

    resetDatabase(username) {
        const oldProfile = this.getProfile(username);
        this.saveConversations(username, []);
        this.saveWeakSpots(username, []);
        this.saveAgentTraces(username, []);
        
        // Preserve streak/XP if reset is called so we don't clear their settings-based updates unnecessarily
        if (oldProfile) {
            oldProfile.streak_count = 1;
            oldProfile.last_activity_date = new Date().toISOString().split('T')[0];
            oldProfile.xp_score = 0;
            oldProfile.daily_xp_goal = 50;
            this.saveProfile(username, oldProfile);
        }
    }
};

// --------------------------------------------------------------------------
// MOCK RESPONSES FOR OFFLINE RUNS OR MISSING API KEYS
// --------------------------------------------------------------------------
const MockData = {
    getMockEvaluation(userMsg, targetLang, level) {
        const msgNormalized = userMsg.toLowerCase().trim();
        let isCorrect = true;
        let feedback = "Good response! Your phrasing is natural and grammatically correct.";
        let highlightedText = userMsg;
        let suggestedCorrection = userMsg;
        let detectedWeakSpots = [];

        if (targetLang === "Bengali") {
            if (msgNormalized.includes("achem") || msgNormalized.includes("ache") || msgNormalized.includes("bhalo achem")) {
                isCorrect = false;
                feedback = "In Bengali, the first-person conjugation for 'to be' (I am) is 'আছি' (achi). 'আছেন' (achen) or 'আছে' (ache) are used for second/third person.";
                highlightedText = userMsg.replace(/achem/g, "<s>achem</s>").replace(/ache/g, "<s>ache</s>");
                suggestedCorrection = "আমি ভালো আছি (Ami bhalo achi)";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "আমি with আছি conjugation",
                    details: "Conjugating first person pronoun 'ami' with verb 'achi'."
                }];
            }
        } else if (targetLang === "Tamil") {
            if (msgNormalized.includes("irukkanga") || msgNormalized.includes("irukaanga") || msgNormalized.includes("irukkaanga")) {
                isCorrect = false;
                feedback = "In Tamil, the verb ending for first person singular (I am) is '-இருக்கேன்' (-irukken). The ending '-இருக்காங்க' (-irukkanga) is plural or polite third-person.";
                highlightedText = userMsg.replace(/irukkanga/g, "<s>irukkanga</s>");
                suggestedCorrection = "நான் நல்லா இருக்கேன் (Naan nalla irukken)";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "நான் with இருக்கேன் conjugation",
                    details: "Tamil first-person subject-verb agreement."
                }];
            }
        } else if (targetLang === "Hindi") {
            if (msgNormalized.includes("jata hai") || msgNormalized.includes("jaata hai") || (msgNormalized.includes("theek hai") && msgNormalized.includes("main"))) {
                isCorrect = false;
                feedback = "In Hindi, the pronoun 'मैं' (I) always pairs with the auxiliary verb 'हूँ' (hoon) in present tense. 'है' (hai) is third-person singular.";
                highlightedText = userMsg.replace(/hai/g, "<s>hai</s>");
                suggestedCorrection = "मैं ठीक हूँ / मैं जाता हूँ (Main theek hoon / Main jata hoon)";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "मैं with हूँ conjugation",
                    details: "Hindi subject auxiliary pairing for first-person pronouns."
                }];
            }
        } else if (targetLang === "Telugu") {
            if (msgNormalized.includes("undi") || msgNormalized.includes("nenu kshemamga undi")) {
                isCorrect = false;
                feedback = "In Telugu, the first-person singular pronoun 'నేను' (Nenu - I) pairs with the auxiliary 'ఉన్నాను' (unnanu). 'ఉంది' (undi) is for third-person feminine/neuter.";
                highlightedText = userMsg.replace(/undi/g, "<s>undi</s>");
                suggestedCorrection = "నేను క్షేమంగా ఉన్నాను (Nenu kshemamga unnanu)";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "నేను with ఉన్నాను conjugation",
                    details: "Telugu first-person auxiliary conjugation."
                }];
            }
        } else if (targetLang === "Marathi") {
            if (msgNormalized.includes("ahet") || msgNormalized.includes("mi thik ahet")) {
                isCorrect = false;
                feedback = "In Marathi, first-person singular 'मी' (Mi - I) takes the auxiliary verb 'आहे' (ahe). 'आहेत' (ahet) is the third-person plural or formal.";
                highlightedText = userMsg.replace(/ahet/g, "<s>ahet</s>");
                suggestedCorrection = "मी ठीक आहे (Mi thik ahe)";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "मी with आहे conjugation",
                    details: "Marathi first-person copula conjugation."
                }];
            }
        } else if (targetLang === "Kannada") {
            if (msgNormalized.includes("iddare") || msgNormalized.includes("nanu chennagiddare")) {
                isCorrect = false;
                feedback = "In Kannada, first-person singular 'ನಾನು' (Nanu - I) pairs with the ending '-ಇದ್ದೇನೆ' (-iddene). The suffix '-ಇದ್ದಾರೆ' (-iddare) is third-person plural.";
                highlightedText = userMsg.replace(/iddare/g, "<s>iddare</s>");
                suggestedCorrection = "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ (Nanu chennagiddene)";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "ನಾನು with ಇದ್ದೇನೆ conjugation",
                    details: "Kannada subject-verb suffix agreement."
                }];
            }
        } else if (targetLang === "Spanish") {
            if (msgNormalized.includes("estar") || msgNormalized.includes("ser bien") || msgNormalized.includes("estoy buenos")) {
                isCorrect = false;
                feedback = "In Spanish, the first-person singular pronoun 'Yo' (I) conjugates with 'estoy' (from 'estar') for states or feelings. Do not use 'estar' in its infinitive form or 'ser'.";
                highlightedText = userMsg.replace(/estar/g, "<s>estar</s>").replace(/ser/g, "<s>ser</s>").replace(/buenos/g, "<s>buenos</s>");
                suggestedCorrection = "Yo estoy bien";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "Yo with estar/ser conjugation",
                    details: "Spanish first-person singular copula verb agreement."
                }];
            }
        } else if (targetLang === "French") {
            if (msgNormalized.includes("je es") || msgNormalized.includes("je suis beaucoup bien") || msgNormalized.includes("je être")) {
                isCorrect = false;
                feedback = "In French, the first-person pronoun 'Je' (I) pairs with the verb 'être' conjugated as 'suis' (I am). 'es' is for 'tu' (you singular).";
                highlightedText = userMsg.replace(/es/g, "<s>es</s>").replace(/être/g, "<s>être</s>");
                suggestedCorrection = "Je suis fatigué / Je suis content";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "Je with être conjugation",
                    details: "French subject-verb agreement for the verb être."
                }];
            }
        } else if (targetLang === "German") {
            if (msgNormalized.includes("ich bist") || msgNormalized.includes("ich sein")) {
                isCorrect = false;
                feedback = "In German, the first-person pronoun 'Ich' (I) conjugates with 'sein' as 'bin' (am). 'bist' is the conjugation for 'du' (you singular).";
                highlightedText = userMsg.replace(/bist/g, "<s>bist</s>").replace(/sein/g, "<s>sein</s>");
                suggestedCorrection = "Ich bin müde / Ich bin froh";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "Ich with sein conjugation",
                    details: "German subject-verb agreement for the verb sein."
                }];
            }
        } else if (targetLang === "English") {
            if (msgNormalized.includes("i is") || msgNormalized.includes("i are") || msgNormalized.includes("i be")) {
                isCorrect = false;
                feedback = "In English, the first-person pronoun 'I' pairs with the verb 'to be' conjugated as 'am'. 'is' is for third-person singular, and 'are' is for second-person/plural.";
                highlightedText = userMsg.replace(/is/g, "<s>is</s>").replace(/are/g, "<s>are</s>").replace(/be/g, "<s>be</s>");
                suggestedCorrection = "I am fine / I am well";
                detectedWeakSpots = [{
                    category: "grammar",
                    item: "I with am conjugation",
                    details: "English subject-verb agreement for the verb to be."
                }];
            }
        }

        return {
            is_correct: isCorrect,
            feedback,
            highlighted_text: highlightedText,
            suggested_correction: suggestedCorrection,
            detected_weak_spots: detectedWeakSpots
        };
    },

    getMockTutorReply(userMsg, targetLang, level, evaluation, scenario = null) {
        if (scenario && scenario !== "Casual Chat") {
            const roleplayMocks = {
                "Ordering Food at a Restaurant": {
                    "Bengali": {
                        reply_target_language: "নমস্কার! রেস্টুরেন্টে আপনাকে স্বাগতম। আপনি আজ কি খেতে চান?",
                        reply_english_translation: "Namaskar! Welcome to the restaurant. What would you like to eat today?",
                        learning_notes: "রেস্টুরেন্ট (restaurant) is restaurant. খেতে চান (khete chan) means want to eat.",
                        pronunciation_target: "রেস্টুরেন্টে আপনাকে স্বাগতম"
                    },
                    "Hindi": {
                        reply_target_language: "नमस्ते! हमारे रेस्टोरेंट में आपका स्वागत है। आज आप क्या खाना पसंद करेंगे?",
                        reply_english_translation: "Namaste! Welcome to our restaurant. What would you like to eat today?",
                        learning_notes: "स्वागत (swagat) means welcome. खाना पसंद करेंगे (khana pasand karenge) means would prefer to eat.",
                        pronunciation_target: "आपका स्वागत है"
                    },
                    "Spanish": {
                        reply_target_language: "¡Hola! Bienvenido al restaurante. ¿Qué le gustaría comer hoy?",
                        reply_english_translation: "Hello! Welcome to the restaurant. What would you like to eat today?",
                        learning_notes: "Comer means to eat. Le gustaría means you would like.",
                        pronunciation_target: "Bienvenido al restaurante"
                    }
                },
                "Hotel Check-in": {
                    "Bengali": {
                        reply_target_language: "নমস্কার! হোটেলে আপনাকে স্বাগতম। আপনার কি বুকিং আছে?",
                        reply_english_translation: "Hello! Welcome to the hotel. Do you have a booking?",
                        learning_notes: "বুকিং (booking) is reservation. হোটেল (hotel) is hotel.",
                        pronunciation_target: "হোটেলে আপনাকে স্বাগতম"
                    },
                    "Hindi": {
                        reply_target_language: "नमस्ते! होटल में आपका स्वागत है। क्या आपके नाम पर कोई बुकिंग है?",
                        reply_english_translation: "Namaste! Welcome to the hotel. Is there a booking under your name?",
                        learning_notes: "बुकिंग (booking) is reservation. नाम पर (naam par) means under name.",
                        pronunciation_target: "होटल में आपका स्वागत"
                    },
                    "Spanish": {
                        reply_target_language: "¡Hola! Bienvenido al hotel. ¿Tiene una reserva a su nombre?",
                        reply_english_translation: "Hello! Welcome to the hotel. Do you have a reservation under your name?",
                        learning_notes: "Reserva means reservation. Nombre means name.",
                        pronunciation_target: "Tiene una reserva"
                    }
                },
                "Asking for Directions": {
                    "Bengali": {
                        reply_target_language: "নমস্কার! আমি আপনাকে সাহায্য করতে পারি। আপনি কোথায় যেতে চান?",
                        reply_english_translation: "Hello! I can help you. Where do you want to go?",
                        learning_notes: "সাহায্য (sahajjo) means help. কোথায় (kothay) means where.",
                        pronunciation_target: "সাহায্য করতে পারি"
                    },
                    "Hindi": {
                        reply_target_language: "नमस्ते! मैं आपकी मदद कर सकता हूँ। आप कहाँ जाना चाहते हैं?",
                        reply_english_translation: "Namaste! I can help you. Where do you want to go?",
                        learning_notes: "मदद (madad) means help. कहाँ (kahan) means where.",
                        pronunciation_target: "मदद कर सकता हूँ"
                    },
                    "Spanish": {
                        reply_target_language: "¡Hola! Puedo ayudarte. ¿A dónde quieres ir?",
                        reply_english_translation: "Hello! I can help you. Where do you want to go?",
                        learning_notes: "Puedo ayudarte means I can help you. Dónde quieres ir means where do you want to go.",
                        pronunciation_target: "Puedo ayudarte"
                    }
                },
                "Shopping at a Local Bazaar": {
                    "Bengali": {
                        reply_target_language: "নমস্কার! এই শাড়িটি খুব সুন্দর। আপনি এটি কিনতে চান?",
                        reply_english_translation: "Hello! This saree is very beautiful. Do you want to buy it?",
                        learning_notes: "সুন্দর (sundor) means beautiful. কিনতে চান (kinte chan) means want to buy.",
                        pronunciation_target: "এটি কিনতে চান"
                    },
                    "Hindi": {
                        reply_target_language: "नमस्ते! यह कुर्ता बहुत सुंदर है। क्या आप इसे खरीदना चाहते हैं?",
                        reply_english_translation: "Namaste! This kurta is very beautiful. Do you want to buy it?",
                        learning_notes: "सुंदर (sundar) means beautiful. खरीदना (khareedna) means to buy.",
                        pronunciation_target: "खरीदना चाहते हैं"
                    },
                    "Spanish": {
                        reply_target_language: "¡Hola! Esta camiseta es muy bonita. ¿Quieres comprarla?",
                        reply_english_translation: "Hello! This t-shirt is very nice. Do you want to buy it?",
                        learning_notes: "Comprarla means to buy it. Bonita means pretty/nice.",
                        pronunciation_target: "Quieres comprarla"
                    }
                }
            };
            
            const scenarioMocks = roleplayMocks[scenario];
            if (scenarioMocks) {
                const langMock = scenarioMocks[targetLang] || scenarioMocks["Spanish"];
                if (langMock) return langMock;
            }
        }

        const mockReplies = {
            "Bengali": {
                reply_target_language: "চমৎকার! আপনি কি আজ বাংলা ব্যাকরণ অনুশীলন করতে চান, নাকি আমরা সাধারণ আড্ডা দেবो?",
                reply_english_translation: "Wonderful! Would you like to practice Bengali grammar today, or shall we just chat?",
                learning_notes: "The word 'ব্যাকরণ' (byakoron) means grammar, and 'আড্ডা' (adda) is a popular Bengali word for casual conversation.",
                pronunciation_target: "বাংলা ব্যাকরণ"
            },
            "Tamil": {
                reply_target_language: "மிக்க மகிழ்ச்சி! இன்று நாம் எந்த தலைப்பில் பேசலாம்? உணவு அல்லது பயணம்?",
                reply_english_translation: "Very glad! What topic shall we talk about today? Food or travel?",
                learning_notes: "மகிழ்ச்சி (Magizhchi) means happiness/glad. உணவு (Unavu) means food. பயணம் (Payanam) means travel.",
                pronunciation_target: "மிக்க மகிழ்ச்சி"
            },
            "Hindi": {
                reply_target_language: "यह सुनकर बहुत अच्छा लगा! आज आप हिंदी में क्या सीखना चाहेंगे?",
                reply_english_translation: "Glad to hear that! What would you like to learn in Hindi today?",
                learning_notes: "लगा (laga) is the past tense form of 'lagna' (to feel/seem). 'सुनकर' (sunkar) means 'having heard'.",
                pronunciation_target: "बहुत अच्छा लगा"
            },
            "Telugu": {
                reply_target_language: "చాలా సంతోషం! ఈరోజు మనం తెలుగులో ఏ విషయం గురించి మాట్లాడుకుందాం?",
                reply_english_translation: "Very happy! What topic shall we talk about in Telugu today?",
                learning_notes: "సంతోషం (Santhosham) means happiness. విషయం (Vishayam) means topic/matter.",
                pronunciation_target: "చాలా సంతోషం"
            },
            "Marathi": {
                reply_target_language: "खूप छान! आज तुम्हाला मराठीत काय शिकायला आवडेल?",
                reply_english_translation: "Very nice! What would you like to learn in Marathi today?",
                learning_notes: "छान (chhan) means nice/good. शिकायला आवडेल (shikayla aavdel) means would like to learn.",
                pronunciation_target: "खूप छान"
            },
            "Kannada": {
                reply_target_language: "ತುಂಬಾ ಸಂತೋಷ! ಇಂದು ನಾವು ಕನ್ನಡದಲ್ಲಿ ಯಾವ ವಿಷಯದ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?",
                reply_english_translation: "Very happy! Which topic shall we talk about in Kannada today?",
                learning_notes: "ತುಂಬಾ (Tumba) means very/much. ಮಾತನಾಡೋಣ (Maatnadoana) means let's speak.",
                pronunciation_target: "ತುಂಬಾ ಸಂತೋಷ"
            },
            "Spanish": {
                reply_target_language: "¡Excelente! ¿De qué tema te gustaría hablar hoy? ¿Comida, pasatiempos o viajes?",
                reply_english_translation: "Excellent! What topic would you like to talk about today? Food, hobbies or travel?",
                learning_notes: "Pasatiempos means hobbies. Viajes means travel/trips.",
                pronunciation_target: "¡Excelente!"
            },
            "French": {
                reply_target_language: "Magnifique ! Quel sujet voudrais-tu aborder aujourd'hui ? La cuisine, les loisirs ou le voyage ?",
                reply_english_translation: "Magnificent! What subject would you like to cover today? Cooking, hobbies or travel?",
                learning_notes: "Loisirs means hobbies. Voyage means travel/trip.",
                pronunciation_target: "Magnifique !"
            },
            "German": {
                reply_target_language: "Wunderbar! Welches Thema möchtest du heute besprechen? Essen, Hobbys oder Reisen?",
                reply_english_translation: "Wunderbar! Welches Thema möchtest du heute besprechen? Essen, Hobbys oder Reisen?",
                learning_notes: "Essen means food. Reisen means travel.",
                pronunciation_target: "Wunderbar!"
            },
            "English": {
                reply_target_language: "Wonderful! What topic would you like to speak about today? Food, hobbies or travel?",
                reply_english_translation: "Wonderful! What topic would you like to speak about today? Food, hobbies or travel?",
                learning_notes: "Hobbies means activities done in free time. Travel means going on a trip.",
                pronunciation_target: "Wonderful!"
            }
        };

        return mockReplies[targetLang] || {
            reply_target_language: `Nice response. Let's continue practicing ${targetLang}!`,
            reply_english_translation: `Nice response. Let's continue practicing ${targetLang}!`,
            learning_notes: "Keep practicing daily.",
            pronunciation_target: targetLang
        };
    }
};

// --------------------------------------------------------------------------
// GEMINI DIRECT CALL CLIENT
// --------------------------------------------------------------------------
async function callGeminiApi(prompt, apiKey, systemInstruction = null, responseSchema = null) {
    if (!apiKey || apiKey === "MOCK") {
        throw new Error("Missing or mock API Key.");
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
            temperature: 0.3
        }
    };
    if (systemInstruction) {
        payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    if (responseSchema) {
        payload.generationConfig.responseMimeType = "application/json";
        payload.generationConfig.responseSchema = responseSchema;
    }

    const response = await originalFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const txt = await response.text();
        throw new Error(`Gemini API Error (${response.status}): ${txt}`);
    }

    const data = await response.json();
    try {
        return data.candidates[0].content.parts[0].text;
    } catch (e) {
        throw new Error(`Parse error: ${e}. Raw: ${JSON.stringify(data)}`);
    }
}

// --------------------------------------------------------------------------
// AGENT WORKSPACE IMPLEMENTATIONS
// --------------------------------------------------------------------------

class EvaluationAgent {
    constructor(apiKey) {
        this.apiKey = apiKey;
    }

    async evaluate(userMessage, targetLanguage, proficiencyLevel, pronunciationContext = null) {
        let thought = `Evaluating user input in ${targetLanguage} at ${proficiencyLevel} level.\nUser input: '${userMessage}'\n`;
        if (pronunciationContext) {
            thought += `Pronunciation confidence and transcription metadata: ${JSON.stringify(pronunciationContext)}\n`;
        }

        const systemInstruction = `You are a helpful and expert linguistic evaluator for ${targetLanguage} learners. Your job is to analyze the learner's typed or spoken text and check for grammar, spelling, vocabulary, and phonetic mistakes.
Guidelines:
1. Evaluate based on the user's selected level: 'Beginner', 'Intermediate', or 'Advanced'. Be encouraging and lenient for beginners, but more precise for advanced learners.
2. Identify any grammatical errors (e.g. incorrect verb conjugations, tense, gender markers, or postposition use).
3. If pronunciation details are provided, incorporate them. (e.g. if the user tried to say a word and failed, or the spoken confidence score is very low).
4. Output a structured JSON response identifying if the input is correct, providing constructive feedback (in English), a highlighted version of their text highlighting where the error is (using <s>mistake</s> tags), a corrected version, and a list of specific weak spots.`;

        const schema = {
            type: "OBJECT",
            properties: {
                is_correct: { type: "BOOLEAN" },
                feedback: { type: "STRING" },
                highlighted_text: { type: "STRING" },
                suggested_correction: { type: "STRING" },
                detected_weak_spots: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            category: { type: "STRING", enum: ["vocabulary", "grammar", "pronunciation"] },
                            item: { type: "STRING" },
                            details: { type: "STRING" }
                        },
                        required: ["category", "item", "details"]
                    }
                }
            },
            required: ["is_correct", "feedback", "highlighted_text", "suggested_correction", "detected_weak_spots"]
        };

        const prompt = `Evaluate this user turn:\nLanguage: ${targetLanguage}\nLevel: ${proficiencyLevel}\nMessage: ${userMessage}\n` + 
            (pronunciationContext ? `Pronunciation Info: ${JSON.stringify(pronunciationContext)}\n` : "");

        let isMock = false;
        let result;
        try {
            if (!this.apiKey || this.apiKey === "api_key_test" || this.apiKey.length < 5) throw new Error("Mock Path");
            const responseText = await callGeminiApi(prompt, this.apiKey, systemInstruction, schema);
            result = JSON.parse(responseText);
        } catch (e) {
            isMock = true;
            result = MockData.getMockEvaluation(userMessage, targetLanguage, proficiencyLevel);
        }

        const username = LocalDB.getActiveUser();
        LocalDB.addAgentTrace(username, {
            agent_name: "EvaluationAgent",
            thought: thought + `Agent Reasoned: The user message was evaluated. (Mock Run: ${isMock}). Correct: ${result.is_correct}.`,
            input_data: JSON.stringify({ message: userMessage, language: targetLanguage, level: proficiencyLevel, pronunciation: pronunciationContext }),
            output_data: JSON.stringify(result)
        });

        return result;
    }
}

class MemoryAgent {
    constructor() {}

    retrieveMemory(username) {
        const thought = "Querying weak spots from database to build contextual memory for the Tutor Agent.";
        const spots = LocalDB.getWeakSpots(username).slice(0, 10);
        
        LocalDB.addAgentTrace(username, {
            agent_name: "MemoryAgent",
            thought: thought,
            input_data: "Query: recent active weak spots",
            output_data: JSON.stringify({ retrieved_weak_spots: spots })
        });
        return spots;
    }

    updateMemory(username, detectedWeakSpots) {
        const thought = `Updating user memory with ${detectedWeakSpots.length} detected weak spots.`;
        const savedItems = [];
        for (let ws of detectedWeakSpots) {
            if (ws.category && ws.item) {
                LocalDB.upsertWeakSpot(username, {
                    category: ws.category,
                    item: ws.item,
                    details: ws.details,
                    count_delta: 1,
                    mastery_delta: -15
                });
                savedItems.push(`${ws.category}:${ws.item}`);
            }
        }

        LocalDB.addAgentTrace(username, {
            agent_name: "MemoryAgent",
            thought: thought,
            input_data: JSON.stringify(detectedWeakSpots),
            output_data: JSON.stringify({ status: "updated", items: savedItems })
        });
    }

    markMastered(username, category, item) {
        const thought = `Increasing mastery score for weak spot: ${category}:${item}`;
        LocalDB.upsertWeakSpot(username, {
            category,
            item,
            details: null,
            count_delta: 0,
            mastery_delta: 20
        });

        LocalDB.addAgentTrace(username, {
            agent_name: "MemoryAgent",
            thought: thought,
            input_data: JSON.stringify({ category, item }),
            output_data: JSON.stringify({ status: "increased_mastery" })
        });
    }
}

class TutorAgent {
    constructor(apiKey) {
        this.apiKey = apiKey;
    }

    async generateReply(userMessage, history, targetLanguage, proficiencyLevel, weakSpots, evaluation, scenario = null) {
        const thought = `Generating conversational reply in ${targetLanguage} (${proficiencyLevel}).\nScenario: ${scenario || 'Casual Chat'}\nActive Weak Spots: ${weakSpots.map(w => w.item).join(', ')}\nEvaluation Correctness=${evaluation.is_correct}.\n`;

        let systemInstruction = `You are Bolo, a supportive, engaging and friendly AI tutor for ${targetLanguage}.
Your goal is to converse with the user naturally. Adjust your vocabulary, grammatical complexity, and response length to match the user's level: '${proficiencyLevel}'.
- Beginner: Use short, simple sentences, common greetings, and slow/easy words. Add English translation support.
- Intermediate: Use slightly longer sentences, introduce common idioms, and talk about everyday scenarios (e.g. food, work, travel, family).
- Advanced: Converse fluently with rich vocabulary, complex grammatical structures, and cultural idioms.

Core Tutor Rules:
1. Always reply in the target language script (e.g. Bengali script for Bengali, Tamil script for Tamil, Devanagari script for Hindi).
2. Integrate user weak spots into your responses when possible. For example, if a user has a weak spot in vocabulary (e.g., 'dokan' in Bengali or 'kadai' in Tamil, which means shop), write a sentence that uses that word so they see it in context, or prompt them to use it.
3. If the user made a mistake in the last turn (as indicated in the evaluation), address it kindly and encourage them. Use a small teaching tip in your response.
4. Keep the conversation interactive by asking a question at the end of your message to prompt the user to reply.
5. Provide a separate English translation and a short learning tip (learning_notes) explaining key vocabulary or grammar.
6. Optional Pronunciation Practice: If you think the user should practice pronouncing a specific word or phrase from your reply, put it in the 'pronunciation_target' field. Keep it short (1-5 words).`;

        if (scenario && scenario !== "Casual Chat") {
            systemInstruction += `\n\nCURRENT ROLEPLAY SCENARIO: You are roleplaying in the following scenario: '${scenario}'. You must act as the character in this scenario (e.g. if ordering food at a restaurant, you are the waiter/waitress; if hotel check-in, you are the receptionist; if asking for directions, you are a helpful local passerby). Do not break character, and guide the user through the scenario step-by-step.`;
        }

        const schema = {
            type: "OBJECT",
            properties: {
                reply_target_language: { type: "STRING" },
                reply_english_translation: { type: "STRING" },
                learning_notes: { type: "STRING" },
                pronunciation_target: { type: "STRING" }
            },
            required: ["reply_target_language", "reply_english_translation", "learning_notes", "pronunciation_target"]
        };

        let historyText = "";
        for (let h of history.slice(-8)) {
            historyText += `${h.sender.toUpperCase()}: ${h.text}\n`;
        }

        let weakSpotsText = "";
        if (weakSpots && weakSpots.length) {
            weakSpotsText = "User's current weak spots (prioritize testing/reviewing these):\n";
            for (let ws of weakSpots) {
                weakSpotsText += `- ${ws.category.toUpperCase()}: '${ws.item}' (Mastery: ${ws.mastery_score}%, Details: ${ws.details})\n`;
            }
        }

        const prompt = `Here is the dialogue history:\n${historyText}\nCurrent Weak Spots:\n${weakSpotsText}\nLatest Evaluation of User:\n- Correct: ${evaluation.is_correct}\n- Correction: ${evaluation.suggested_correction}\n- Evaluation Feedback: ${evaluation.feedback}\n\nUser's Message: ${userMessage}\n\nGenerate your reply now, ensuring you structure it according to the requested schema. Make sure you end with a question that encourages them to respond.`;

        let isMock = false;
        let result;
        try {
            if (!this.apiKey || this.apiKey === "api_key_test" || this.apiKey.length < 5) throw new Error("Mock Path");
            const responseText = await callGeminiApi(prompt, this.apiKey, systemInstruction, schema);
            result = JSON.parse(responseText);
        } catch (e) {
            isMock = true;
            result = MockData.getMockTutorReply(userMessage, targetLanguage, proficiencyLevel, evaluation, scenario);
        }

        const username = LocalDB.getActiveUser();
        LocalDB.addAgentTrace(username, {
            agent_name: "TutorAgent",
            thought: thought + `Agent Reasoned: Formulated reply in target script. (Mock Run: ${isMock}). Pronunciation practice prompt: '${result.pronunciation_target}'`,
            input_data: JSON.stringify({ message: userMessage, history_len: history.length, weak_spots: weakSpotsText, evaluation: evaluation }),
            output_data: JSON.stringify(result)
        });

        return result;
    }
}

class OrchestratorAgent {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.evaluator = new EvaluationAgent(apiKey);
        this.memoryMgr = new MemoryAgent();
        this.tutor = new TutorAgent(apiKey);
    }

    async processTurn(userMessage, history, targetLanguage, proficiencyLevel, pronunciationContext = null, scenario = null) {
        const logs = [];
        const username = LocalDB.getActiveUser();

        function logStep(agent, message, data = null) {
            const timestamp = new Date().toLocaleTimeString();
            logs.push({
                time: timestamp,
                agent: agent,
                message: message,
                data: data
            });
        }

        try {
            logStep("Orchestrator", `Received user turn in ${targetLanguage} (${proficiencyLevel}). Scenario: ${scenario || 'Casual Chat'}. Starting processing pipeline.`);
            
            // Step 2: Retrieve Weak Spots
            logStep("MemoryAgent", "Retrieving learner's active weak spots from database.");
            let weakSpots = this.memoryMgr.retrieveMemory(username);
            logStep("MemoryAgent", `Retrieved ${weakSpots.length} weak spots from memory.`, { weak_spots: weakSpots });
            
            // Step 3: Evaluate User Input
            logStep("EvaluationAgent", `Analyzing user input for grammatical errors and phonetic accuracy.`, { input: userMessage });
            const evaluation = await this.evaluator.evaluate(userMessage, targetLanguage, proficiencyLevel, pronunciationContext);
            logStep("EvaluationAgent", `Evaluation complete. Correctness: ${evaluation.is_correct}`, evaluation);
            
            // Step 4: Update Memory
            if (!evaluation.is_correct && evaluation.detected_weak_spots && evaluation.detected_weak_spots.length) {
                logStep("MemoryAgent", "Updating database with new weak spots and decrementing mastery.");
                this.memoryMgr.updateMemory(username, evaluation.detected_weak_spots);
                weakSpots = this.memoryMgr.retrieveMemory(username);
            } else if (evaluation.is_correct) {
                for (let ws of weakSpots) {
                    if (userMessage.toLowerCase().includes(ws.item.toLowerCase())) {
                        logStep("MemoryAgent", `Learner correctly used weak spot item '${ws.item}'. Boosting mastery score.`);
                        this.memoryMgr.markMastered(username, ws.category, ws.item);
                    }
                }
                weakSpots = this.memoryMgr.retrieveMemory(username);
            }
            
            // Step 5: Tutor Formulate Reply
            logStep("TutorAgent", `Generating conversational response. Scenario: ${scenario || 'Casual Chat'}. Incorporating active weak spots for practice.`);
            const tutorReply = await this.tutor.generateReply(userMessage, history, targetLanguage, proficiencyLevel, weakSpots, evaluation, scenario);
            logStep("TutorAgent", "Tutor reply formulated successfully.", tutorReply);
            
            logStep("Orchestrator", "Completed turn processing pipeline. Sending payload to client.");
            
            return {
                tutor_reply: tutorReply,
                evaluation: evaluation,
                logs: logs,
                success: true
            };
        } catch (e) {
            console.error("Orchestration failed:", e);
            logStep("Orchestrator", `FATAL ERROR during turn processing: ${e.message}`, { traceback: e.stack });
            return {
                success: false,
                error: e.message,
                logs: logs
            };
        }
    }
}

// --------------------------------------------------------------------------
// PRONUNCIATION ALIGNMENT UTILS
// --------------------------------------------------------------------------
function alignWords(expectedStr, actualStr) {
    function normalize(s) {
        const puncts = '.,?!;:"()[]{}।-\'’';
        let clean = s;
        for (let p of puncts) {
            clean = clean.split(p).join(' ');
        }
        return clean.trim().toLowerCase().split(/\s+/).filter(w => w);
    }
    const expectedWords = normalize(expectedStr);
    const actualWords = normalize(actualStr);
    const alignment = [];
    let actualIdx = 0;
    let correctCount = 0;
    for (let eWord of expectedWords) {
        let matched = false;
        const limit = Math.min(4, actualWords.length - actualIdx);
        for (let offset = 0; offset < limit; offset++) {
            const aWord = actualWords[actualIdx + offset];
            if (eWord === aWord) {
                actualIdx += offset + 1;
                matched = true;
                correctCount++;
                break;
            }
        }
        if (matched) {
            alignment.push({ word: eWord, status: "correct" });
        } else {
            alignment.push({ word: eWord, status: "incorrect" });
        }
    }
    const score = expectedWords.length ? Math.round((correctCount / expectedWords.length) * 100) : 0;
    return { score, alignment };
}

// --------------------------------------------------------------------------
// QUIZ QUESTIONS BANK
// --------------------------------------------------------------------------
const QUESTIONS_BANK = {
    "Bengali": [
        {
            question: "Which verb form pairs with the first-person pronoun 'আমি' (I)?",
            options: ["আছি (achi)", "আছেন (achen)", "আছে (ache)", "আছো (acho)"],
            correctIndex: 0,
            explanation: "In Bengali, the first-person copula conjugation is 'আছি' (achi). 'আছেন' (achen) is respectful third-person, 'আছে' (ache) is neutral third-person, and 'আছো' (acho) is informal second-person."
        },
        {
            question: "What is the translation of 'Thank you' in Bengali?",
            options: ["ধন্যবাদ (Dhonnobad)", "নমস্কার (Nomoskar)", "স্বাগতম (Swagotom)", "ভালো (Bhalo)"],
            correctIndex: 0,
            explanation: "ধন্যবাদ (Dhonnobad) is the standard word for 'Thank you' in Bengali."
        },
        {
            question: "How do you ask 'How are you?' politely in Bengali?",
            options: ["কেমন আছেন? (Kemon achen?)", "তুমি কেমন আছো? (Tumi kemon acho?)", "ভালো আছি (Bhalo achi)", "কেমন আছিস? (Kemon achis?)"],
            correctIndex: 0,
            explanation: "'কেমন আছেন?' (Kemon achen?) is the polite/formal way to ask how someone is. 'তুমি কেমন আছো?' (Tumi kemon acho?) is informal, and 'কেমন আছিস?' (Kemon achis?) is very informal."
        },
        {
            question: "What does the word 'ব্যাকরণ' (byakoron) translate to in English?",
            options: ["Grammar", "Vocabulary", "Pronunciation", "Language"],
            correctIndex: 0,
            explanation: "'ব্যাকরণ' (byakoron) translates directly to 'Grammar'."
        },
        {
            question: "Which word means 'conversation' or 'chatting session' in Bengali culture?",
            options: ["আড্ডা (Adda)", "কাজ (Kaj)", "খেলা (Khela)", "বই (Boi)"],
            correctIndex: 0,
            explanation: "'আড্ডা' (Adda) is a unique Bengali term for a casual chat or informal gathering."
        }
    ],
    "Tamil": [
        {
            question: "Which auxiliary ending matches the first-person singular pronoun 'நான்' (I)?",
            options: ["-இருக்கேன் (-irukken)", "-இருக்காங்க (-irukkanga)", "-இருக்கீங்க (-irukkinga)", "-இருக்கார் (-irukkar)"],
            correctIndex: 0,
            explanation: "In Tamil, the first-person singular suffix is '-இருக்கேன்' (-irukken). The suffix '-இருக்காங்க' is plural/polite third-person, and '-இருக்கீங்க' is polite second-person."
        },
        {
            question: "What is the Tamil word for 'Thank you'?",
            options: ["நன்றி (Nandri)", "வணக்கம் (Vanakkam)", "மகிழ்ச்சி (Magizhchi)", "உணவு (Unavu)"],
            correctIndex: 0,
            explanation: "நன்றி (Nandri) is the Tamil word for 'Thank you'."
        },
        {
            question: "How do you say 'How are you?' politely in Tamil?",
            options: ["எப்படி இருக்கீங்க? (Eppadi irukkinga?)", "எப்படி இருக்கே? (Eppadi irukke?)", "நல்லா இருக்கேன் (Nalla irukken)", "உணவு என்ன? (Unavu enna?)"],
            correctIndex: 0,
            explanation: "'எப்படி இருக்கீங்க?' (Eppadi irukkinga?) is the polite and standard way to ask 'How are you?'."
        },
        {
            question: "What does the word 'பயணம்' (payanam) mean?",
            options: ["Travel / Journey", "Food", "Happiness", "Language"],
            correctIndex: 0,
            explanation: "'பயணம்' (payanam) translates to travel, trip, or journey."
        },
        {
            question: "What does the Tamil word 'உணவு' (unavu) mean?",
            options: ["Food", "Book", "House", "Friend"],
            correctIndex: 0,
            explanation: "'உணவு' (unavu) means food in Tamil."
        }
    ],
    "Hindi": [
        {
            question: "Which auxiliary verb pairs with 'मैं' (I) in the present tense?",
            options: ["हूँ (hoon)", "है (hai)", "हैं (hain)", "हो (ho)"],
            correctIndex: 0,
            explanation: "In present tense Hindi, 'मैं' (I) always conjugates with the auxiliary 'हूँ' (hoon). 'है' (hai) is for singular third person, 'हैं' (hain) for plural/formal third person, and 'हो' (ho) for second person."
        },
        {
            question: "What does 'सुनकर' (sunkar) translate to in English?",
            options: ["Having heard", "Having seen", "Having spoken", "Having written"],
            correctIndex: 0,
            explanation: "'सुनकर' (sunkar) means 'having heard' (derived from the verb sunna, to hear)."
        },
        {
            question: "What is the standard formal translation of 'Thank you' in Hindi?",
            options: ["धन्यवाद (Dhanyavaad)", "नमस्ते (Namaste)", "शुक्रिया (Shukriya)", "सुप्रभात (Suprabhaat)"],
            correctIndex: 0,
            explanation: "धन्यवाद (Dhanyavaad) is the formal Hindi word for 'Thank you'."
        },
        {
            question: "Translate the sentence: 'Aap kaise hain?'",
            options: ["How are you? (Formal)", "What is your name?", "I am fine.", "Where are you going?"],
            correctIndex: 0,
            explanation: "'आप कैसे हैं?' (Aap kaise hain?) means 'How are you?' in a polite/formal context."
        },
        {
            question: "What does 'बहुत अच्छा लगा' (Bahut achha laga) mean?",
            options: ["Glad to hear / felt very good", "Felt very bad", "Goodbye", "Excuse me"],
            correctIndex: 0,
            explanation: "'बहुत अच्छा लगा' means 'felt very good' or 'glad to hear'."
        }
    ],
    "Telugu": [
        {
            question: "Which auxiliary verb matches with 'నేను' (I) in Telugu?",
            options: ["ఉన్నాను (unnanu)", "ఉంది (undi)", "ఉన్నారు (unnaru)", "ఉన్నావు (unnavu)"],
            correctIndex: 0,
            explanation: "In Telugu, 'నేను' (Nenu) pairs with 'ఉన్నాను' (unnanu). 'ఉంది' (undi) is third-person singular feminine/neuter."
        },
        {
            question: "What does 'సంతోషం' (santhosham) mean?",
            options: ["Happiness", "Sadness", "Anger", "Surprise"],
            correctIndex: 0,
            explanation: "'సంతోషం' (santhosham) means happiness or joy in Telugu."
        },
        {
            question: "What is the Telugu word for 'Thank you'?",
            options: ["ధన్యవాదాలు (Dhanyavadalu)", "నమస్కారం (Namaskaram)", "స్వాగతం (Swagatam)", "సంతోషం (Santhosham)"],
            correctIndex: 0,
            explanation: "ధన్యవాదాలు (Dhanyavadalu) is the Telugu word for 'Thank you'."
        },
        {
            question: "Translate: 'Meeru ela unnaru?'",
            options: ["How are you?", "What is your name?", "I am fine.", "Where is the library?"],
            correctIndex: 0,
            explanation: "'మీరు ఎలా ఉన్నారు?' (Meeru ela unnaru?) is the Telugu phrase for 'How are you?'."
        },
        {
            question: "What does the word 'విషయం' (vishayam) mean?",
            options: ["Topic / Matter", "Food", "Vehicle", "Water"],
            correctIndex: 0,
            explanation: "'విషయం' (vishayam) means topic, subject, or matter."
        }
    ],
    "Marathi": [
        {
            question: "Which copula verb pairs with the first-person singular pronoun 'मी' (I) in Marathi?",
            options: ["आहे (ahe)", "आहेत (ahet)", "आहेस (ahes)", "आहोत (ahot)"],
            correctIndex: 0,
            explanation: "In Marathi, 'मी' (Mi) pairs with 'आहे' (ahe). 'आहेत' (ahet) is for plural/formal third person, 'आहेस' (ahes) is for informal second person, and 'आहोत' (ahot) is for first-person plural."
        },
        {
            question: "What is the Marathi translation of 'Thank you'?",
            options: ["धन्यवाद (Dhanyavaad)", "नमस्कार (Namaskar)", "स्वागत (Swagat)", "छान (Chhan)"],
            correctIndex: 0,
            explanation: "धन्यवाद (Dhanyavaad) is the Marathi term for 'Thank you'."
        },
        {
            question: "What does the Marathi word 'छान' (chhan) mean?",
            options: ["Nice / Good", "Bad", "Angry", "Big"],
            correctIndex: 0,
            explanation: "'छान' (chhan) means nice, pleasant, or good."
        },
        {
            question: "Translate: 'Tumhi kase ahat?'",
            options: ["How are you? (Polite)", "Who are you?", "Where do you live?", "What do you do?"],
            correctIndex: 0,
            explanation: "'तुम्ही कसे आहात?' (Tumhi kase ahat?) translates to 'How are you?' in polite/plural Marathi."
        },
        {
            question: "What does 'शिकायला आवडेल' (shikayla aavdel) mean?",
            options: ["Would like to learn", "Would like to play", "Would like to eat", "Would like to read"],
            correctIndex: 0,
            explanation: "'शिकायला आवडेल' (shikayla aavdel) means 'would like to learn' in Marathi."
        }
    ],
    "Kannada": [
        {
            question: "Which verb suffix goes with the first-person pronoun 'ನಾನು' (I) in Kannada?",
            options: ["-ಇದ್ದೇನೆ (-iddene)", "-ಇದ್ದಾರೆ (-iddare)", "-ಇದ್ದೀಯ (-iddiya)", "-ಇದ್ದೇವೆ (-iddeve)"],
            correctIndex: 0,
            explanation: "In Kannada, the first-person singular suffix is '-ಇದ್ದೇನೆ' (-iddene). The suffix '-ಇದ್ದಾರೆ' is plural/respectful third-person, and '-ಇದ್ದೇವೆ' is first-person plural."
        },
        {
            question: "What is the Kannada word for 'Thank you'?",
            options: ["ಧನ್ಯವಾದಗಳು (Dhanyavadagalu)", "ನಮಸ್ಕಾರ (Namaskara)", "ಸ್ವಾಗತ (Swagata)", "ಸಂತೋಷ (Santhosha)"],
            correctIndex: 0,
            explanation: "ಧನ್ಯವಾದಗಳು (Dhanyavadagalu) is the Kannada word for 'Thank you'."
        },
        {
            question: "What does the Kannada word 'ತುಂಬಾ' (tumba) mean?",
            options: ["Very / Much", "Little", "Fast", "Slow"],
            correctIndex: 0,
            explanation: "'ತುಂಬಾ' (tumba) means very or much in Kannada."
        },
        {
            question: "Translate: 'Neevu hegiddiri?'",
            options: ["How are you?", "What is your name?", "I am fine.", "Good morning."],
            correctIndex: 0,
            explanation: "'ನೀವು ಹೇಗಿದ್ದೀರಿ?' (Neevu hegiddiri?) is the Kannada phrase for 'How are you?'."
        },
        {
            question: "What does the word 'ಮಾತನಾಡೋಣ' (maatnadoana) translate to?",
            options: ["Let's speak", "Let's play", "Let's read", "Let's write"],
            correctIndex: 0,
            explanation: "'ಮಾತನಾಡೋಣ' (maatnadoana) means 'let's speak' or 'let's talk'."
        }
    ],
    "Spanish": [
        {
            question: "Which conjugation of 'estar' pairs with the first-person singular pronoun 'Yo' (I)?",
            options: ["estoy", "estás", "está", "estamos"],
            correctIndex: 0,
            explanation: "In Spanish, the first-person singular present conjugation of 'estar' (to be) is 'estoy'. 'estás' is second-person informal, 'está' is third-person, and 'estamos' is first-person plural."
        },
        {
            question: "What is the correct Spanish translation of 'Thank you very much'?",
            options: ["Muchas gracias", "De nada", "Por favor", "Hola"],
            correctIndex: 0,
            explanation: "'Muchas gracias' means 'Thank you very much'. 'De nada' means 'You are welcome'."
        },
        {
            question: "How do you informally ask 'How are you?' in Spanish?",
            options: ["¿Cómo estás?", "Yo estoy bien", "¿Cómo se llama?", "Buenos días"],
            correctIndex: 0,
            explanation: "'¿Cómo estás?' is the standard informal way to ask 'How are you?' in Spanish."
        }
    ],
    "French": [
        {
            question: "Which conjugation of 'être' pairs with the pronoun 'Je'?",
            options: ["suis", "es", "est", "sommes"],
            correctIndex: 0,
            explanation: "In French, the present tense conjugation for 'Je' (I) is 'suis'. 'es' is for 'Tu', 'est' is for 'Il/Elle'."
        },
        {
            question: "What does the French word 'voyage' mean?",
            options: ["Travel / Journey", "Food", "Book", "House"],
            correctIndex: 0,
            explanation: "'voyage' means travel, trip, or journey."
        }
    ],
    "German": [
        {
            question: "Which auxiliary verb pairs with 'Ich' in German?",
            options: ["bin", "bist", "ist", "sind"],
            correctIndex: 0,
            explanation: "In German present tense, 'Ich' (I) conjugates with 'sein' as 'bin'."
        },
        {
            question: "What does 'Essen' mean?",
            options: ["Food / To Eat", "Travel", "Hobbies", "Goodbye"],
            correctIndex: 0,
            explanation: "'Essen' in German means food, or the verb to eat."
        }
    ],
    "English": [
        {
            question: "How do you conjugate 'to be' for the pronoun 'I'?",
            options: ["am", "is", "are", "be"],
            correctIndex: 0,
            explanation: "The first-person singular present conjugation of the verb 'to be' is 'am' (I am)."
        },
        {
            question: "What is the correct indefinite article for the word 'apple'?",
            options: ["an", "a", "the", "some"],
            correctIndex: 0,
            explanation: "In English, words starting with a vowel sound use the article 'an' (an apple)."
        }
    ]
};

// --------------------------------------------------------------------------
// FETCH INTERCEPTOR FOR API ROUTING
// --------------------------------------------------------------------------
window.fetch = async function (url, options) {
    if (typeof url !== 'string' || !url.startsWith('/api')) {
        return originalFetch(url, options);
    }

    try {
        const path = url.substring(4); // Remove "/api"
        const method = (options && options.method) || 'GET';
        const body = (options && options.body) ? JSON.parse(options.body) : null;
        
        let responseData = { success: false, error: "Not Found" };
        let status = 404;

        // Custom simulated latency
        await new Promise(resolve => setTimeout(resolve, 300));

        // 1. Auth Status Endpoint
        if (path === '/auth/status' && method === 'GET') {
            const activeUser = LocalDB.getActiveUser();
            if (activeUser) {
                const profile = LocalDB.getProfile(activeUser);
                responseData = { success: true, authenticated: true, username: activeUser, name: profile ? profile.name : activeUser };
            } else {
                responseData = { success: true, authenticated: false };
            }
            status = 200;
        }
        
        // 2. Auth Login Endpoint
        else if (path === '/auth/login' && method === 'POST') {
            const { username, password } = body || {};
            if (LocalDB.validateUser(username, password)) {
                LocalDB.setActiveUser(username);
                const profile = LocalDB.getProfile(username);
                responseData = { success: true, username, name: profile ? profile.name : username };
                status = 200;
            } else {
                responseData = { success: false, error: "Invalid username or password." };
                status = 401;
            }
        }
        
        // 3. Auth Signup Endpoint
        else if (path === '/auth/signup' && method === 'POST') {
            const { username, password } = body || {};
            if (!username || !password) {
                responseData = { success: false, error: "Username and password required." };
                status = 400;
            } else if (username.length < 3) {
                responseData = { success: false, error: "Username must be at least 3 characters." };
                status = 400;
            } else {
                try {
                    LocalDB.registerUser(username, password);
                    LocalDB.setActiveUser(username);
                    responseData = { success: true, username };
                    status = 200;
                } catch (err) {
                    responseData = { success: false, error: err.message };
                    status = 400;
                }
            }
        }
        
        // 4. Auth Signout Endpoint
        else if (path === '/auth/signout' && method === 'POST') {
            LocalDB.clearActiveUser();
            responseData = { success: true };
            status = 200;
        }

        // 5. Dashboard Data
        else if (path === '/dashboard-data' && method === 'GET') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: true, onboarded: false };
            } else {
                const profile = LocalDB.getProfile(username);
                if (!profile || !profile.name) {
                    responseData = { success: true, onboarded: false };
                } else {
                    const conversations = LocalDB.getConversations(username);
                    const weakSpots = LocalDB.getWeakSpots(username);
                    // Mask API Key in response for security
                    const profileCopy = { ...profile };
                    if (profileCopy.api_key) {
                        profileCopy.api_key = profileCopy.api_key.length > 8 
                            ? profileCopy.api_key.substring(0, 4) + "..." + profileCopy.api_key.substring(profileCopy.api_key.length - 4)
                            : "***";
                    }
                    responseData = {
                        success: true,
                        onboarded: true,
                        profile: profileCopy,
                        conversations,
                        weak_spots: weakSpots
                    };
                }
            }
            status = 200;
        }

        // 6. Onboarding / Profile Save
        else if (path === '/onboard' && method === 'POST') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            } else {
                const { name, target_language, level, api_key } = body || {};
                
                // Get old profile to check if api_key needs preserving
                const oldProfile = LocalDB.getProfile(username);
                let savedKey = api_key;
                if (!api_key && oldProfile) {
                    savedKey = oldProfile.api_key;
                }

                const newProfile = { name, target_language, level, api_key: savedKey || "" };
                LocalDB.saveProfile(username, newProfile);
                
                // Clear previous conversations & add welcome message
                LocalDB.resetDatabase(username);

                const welcomeMsgs = {
                    "Bengali": `স্বাগতম ${name}! আমি বোলো, আপনার বাংলা শিক্ষক। আজ আমরা কি নিয়ে কথা বলবো?`,
                    "Tamil": `வணக்கம் ${name}! நான் போலோ, உங்கள் தமிழ் ஆசிரியர். இன்று நாம் எதை பற்றி பேசலாம்?`,
                    "Hindi": `नमस्ते ${name}! मैं बोलो हूँ, आपका हिंदी शिक्षक। आज हम किस बारे में बात करेंगे?`,
                    "Telugu": `స్వాగతం ${name}! నేను బోలో, మీ తెలుగు ట్యూటర్ ని. ఈరోజు మనం దేని గురించి మాట్లాడుకుందాం?`,
                    "Marathi": `स्वागत आहे ${name}! मी बोलो, तुमचा मराठी शिक्षक. आज आपण कशाबद्दल बोलणार आहोत?`,
                    "Kannada": `ಸ್ವಾಗत ${name}! ನಾನು ಬೋಲೋ, ನಿಮ್ಮ ಕನ್ನಡ ಶಿಕ್ಷಕ. ಇಂದು ನಾವು ಯಾವುದರ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?`,
                    "Spanish": `¡Bienvenido ${name}! Soy Bolo, tu tutor de español. ¿De qué hablaremos hoy?`,
                    "French": `Bienvenue ${name} ! Je suis Bolo, ton tuteur de français. De quoi allons-nous parler aujourd'hui ?`,
                    "German": `Willkommen ${name}! Ich bin Bolo, dein Deutschlehrer. Worüber wollen wir heute sprechen?`,
                    "English": `Hello ${name}! I am Bolo, your English tutor. What shall we talk about today?`
                };
                
                const welcomeTranslations = {
                    "Bengali": `Welcome ${name}! I am Bolo, your Bengali tutor. What shall we talk about today?`,
                    "Tamil": `Welcome ${name}! I am Bolo, your Tamil tutor. What shall we talk about today?`,
                    "Hindi": `Welcome ${name}! I am Bolo, your Hindi tutor. What shall we talk about today?`,
                    "Telugu": `Welcome ${name}! I am Bolo, your Telugu tutor. What shall we talk about today?`,
                    "Marathi": `Welcome ${name}! I am Bolo, your Marathi tutor. What shall we talk about today?`,
                    "Kannada": `Welcome ${name}! I am Bolo, your Kannada tutor. What shall we talk about today?`,
                    "Spanish": `Welcome ${name}! I am Bolo, your Spanish tutor. What shall we talk about today?`,
                    "French": `Welcome ${name}! I am Bolo, your French tutor. What shall we talk about today?`,
                    "German": `Welcome ${name}! I am Bolo, your German tutor. What shall we talk about today?`,
                    "English": `Welcome ${name}! I am Bolo, your English tutor. What shall we talk about today?`
                };

                const msg = welcomeMsgs[target_language] || `Hello ${name}!`;
                const trans = welcomeTranslations[target_language] || "Welcome!";

                LocalDB.addConversation(username, {
                    sender: 'tutor',
                    text: msg,
                    translation: trans,
                    feedback: "Starting a fresh language journey!"
                });

                responseData = {
                    success: true,
                    message: "Onboarding complete!",
                    welcome_message: msg,
                    welcome_translation: trans
                };
                status = 200;
            }
        }

        // 7. Change Language
        else if (path === '/change-language' && method === 'POST') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            } else {
                const { target_language } = body || {};
                const profile = LocalDB.getProfile(username);
                if (!profile) {
                    responseData = { success: false, error: "Profile not found." };
                    status = 400;
                } else {
                    LocalDB.resetDatabase(username);
                    profile.target_language = target_language;
                    LocalDB.saveProfile(username, profile);

                    const welcomeMsgs = {
                        "Bengali": `স্বাগতম ${profile.name}! আমি বোলো, আপনার বাংলা শিক্ষক। আজ আমরা কি নিয়ে কথা বলবো?`,
                        "Tamil": `வணக்கம் ${profile.name}! நான் போலோ, உங்கள் தமிழ் ஆசிரியர். இன்று நாம் எதை பற்றி பேசலாம்?`,
                        "Hindi": `नमस्ते ${profile.name}! मैं बोलो हूँ, आपका हिंदी शिक्षक। आज हम किस बारे में बात करेंगे?`,
                        "Telugu": `స్వాగతం ${profile.name}! నేను బోలో, మీ తెలుగు ట్యూటర్ ని. ఈరోజు మనం దేని గురించి మాట్లాడుకుందాం?`,
                        "Marathi": `स्वागत आहे ${profile.name}! मी बोलो, तुमचा मराठी शिक्षक. आज आपण कशाबद्दल बोलणार आहोत?`,
                        "Kannada": `ಸ್ವಾಗತ ${profile.name}! ನಾನು ಬೋಲೋ, ನಿಮ್ಮ ಕನ್ನಡ ಶಿಕ್ಷಕ. ಇಂದು ನಾವು ಯಾವುದರ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ?`,
                        "Spanish": `¡Bienvenido ${profile.name}! Soy Bolo, tu tutor de español. ¿De qué hablaremos hoy?`,
                        "French": `Bienvenue ${profile.name} ! Je suis Bolo, ton tuteur de français. De quoi allons-nous parler aujourd'hui ?`,
                        "German": `Willkommen ${profile.name}! Ich bin Bolo, dein Deutschlehrer. Worüber wollen wir heute sprechen?`,
                        "English": `Hello ${profile.name}! I am Bolo, your English tutor. What shall we talk about today?`
                    };
                    
                    const welcomeTranslations = {
                        "Bengali": `Welcome ${profile.name}! I am Bolo, your Bengali tutor. What shall we talk about today?`,
                        "Tamil": `Welcome ${profile.name}! I am Bolo, your Tamil tutor. What shall we talk about today?`,
                        "Hindi": `Welcome ${profile.name}! I am Bolo, your Hindi tutor. What shall we talk about today?`,
                        "Telugu": `Welcome ${profile.name}! I am Bolo, your Telugu tutor. What shall we talk about today?`,
                        "Marathi": `Welcome ${profile.name}! I am Bolo, your Marathi tutor. What shall we talk about today?`,
                        "Kannada": `Welcome ${profile.name}! I am Bolo, your Kannada tutor. What shall we talk about today?`,
                        "Spanish": `Welcome ${profile.name}! I am Bolo, your Spanish tutor. What shall we talk about today?`,
                        "French": `Welcome ${profile.name}! I am Bolo, your French tutor. What shall we talk about today?`,
                        "German": `Welcome ${profile.name}! I am Bolo, your German tutor. What shall we talk about today?`,
                        "English": `Welcome ${profile.name}! I am Bolo, your English tutor. What shall we talk about today?`
                    };

                    const msg = welcomeMsgs[target_language] || `Hello ${profile.name}!`;
                    const trans = welcomeTranslations[target_language] || "Welcome!";

                    LocalDB.addConversation(username, {
                        sender: 'tutor',
                        text: msg,
                        translation: trans,
                        feedback: "Starting a fresh language journey!"
                    });

                    responseData = {
                        success: true,
                        language: target_language,
                        welcome_message: msg,
                        welcome_translation: trans
                    };
                    status = 200;
                }
            }
        }

        // 8. Chat Message Turn Processing
        else if (path === '/chat' && method === 'POST') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            } else {
                const { message, pronunciation_context, scenario } = body || {};
                const profile = LocalDB.getProfile(username);
                
                if (!profile) {
                    responseData = { success: false, error: "User profile not found." };
                    status = 400;
                } else {
                    const apiKey = profile.api_key || "";
                    const targetLanguage = profile.target_language;
                    const level = profile.level;

                    const conversations = LocalDB.getConversations(username);
                    
                    // Save user message to database
                    LocalDB.addConversation(username, {
                        sender: 'user',
                        text: message
                    });

                    // Orchestrate micro-agents
                    const orchestrator = new OrchestratorAgent(apiKey);
                    const result = await orchestrator.processTurn(
                        message,
                        conversations,
                        targetLanguage,
                        level,
                        pronunciation_context,
                        scenario
                    );

                    if (result.success) {
                        const tutorReply = result.tutor_reply;
                        const evaluation = result.evaluation;

                        // Award 5 XP for active conversation turn
                        LocalDB.updateXpAndStreak(username, 5);

                        // Save tutor message to database
                        LocalDB.addConversation(username, {
                            sender: 'tutor',
                            text: tutorReply.reply_target_language,
                            translation: tutorReply.reply_english_translation,
                            pronunciation_score: (pronunciation_context && pronunciation_context.confidence) ? pronunciation_context.confidence * 100 : null,
                            grammar_score: evaluation.is_correct ? 100 : 50,
                            correction: !evaluation.is_correct ? evaluation.suggested_correction : null,
                            feedback: evaluation.feedback
                        });

                        const weakSpots = LocalDB.getWeakSpots(username);

                        responseData = {
                            success: true,
                            tutor_reply: tutorReply,
                            evaluation: evaluation,
                            logs: result.logs,
                            weak_spots: weakSpots
                        };
                        status = 200;
                    } else {
                        responseData = {
                            success: false,
                            error: result.error,
                            logs: result.logs
                        };
                        status = 500;
                    }
                }
            }
        }

        // 9. Peer Chat Endpoint
        else if (path === '/peer-chat' && method === 'POST') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            } else {
                const { message, language, peer_name, peer_level, peer_country } = body || {};
                const profile = LocalDB.getProfile(username);
                const user_name = profile ? profile.name : 'Learner';
                const user_level = profile ? profile.level : 'Beginner';
                const apiKey = profile ? profile.api_key : '';

                const mockResponses = {
                    "French": {
                        reply: `Salut ${user_name}! C'est super. J'apprends aussi le français!`,
                        translation: `Hi ${user_name}! That's great. I am also learning French!`
                    },
                    "Spanish": {
                        reply: `¡Hola ${user_name}! Qué bien. Yo también estoy estudiando español.`,
                        translation: `Hi ${user_name}! That's cool. I am also studying Spanish.`
                    },
                    "German": {
                        reply: `Hallo ${user_name}! Prima. Ich lerne auch Deutsch.`,
                        translation: `Hello ${user_name}! Great. I am also learning German.`
                    },
                    "Hindi": {
                        reply: `नमस्ते ${user_name}! बहुत अच्छा लगा। मैं भी हिंदी सीख रहा हूँ।`,
                        translation: `Namaste ${user_name}! Nice to meet you. I am also learning Hindi.`
                    },
                    "Bengali": {
                        reply: `নমস্কার ${user_name}! খুব ভালো লাগলো। আমি বাংলা শিখছি।`,
                        translation: `Hello ${user_name}! Nice to meet you. I am learning Bengali.`
                    },
                    "Tamil": {
                        reply: `வணக்கம் ${user_name}! மிக்க மகிழ்ச்சி. நானும் தமிழ் கற்கிறேன்.`,
                        translation: `Hello ${user_name}! Very happy. I am also learning Tamil.`
                    },
                    "Telugu": {
                        reply: `నమస్కారం ${user_name}! చాలా సంతోషం. నేను కూడా తెలుగు నేర్చుకుంటున్నాను.`,
                        translation: `Namaste ${user_name}! Very happy. I am also learning Telugu.`
                    },
                    "Marathi": {
                        reply: `नमस्कार ${user_name}! खूप छान वाटले. मी पण मराठी शिकत आहे.`,
                        translation: `Namaste ${user_name}! Great to meet you. I am also learning Marathi.`
                    },
                    "Kannada": {
                        reply: `ನಮಸ್ಕಾರ ${user_name}! ತುಂಬಾ ಸಂತೋಷ. ನಾನು ಕೂಡ ಕನ್ನಡ ಕಲಿಯುತ್ತಿದ್ದೇನೆ.`,
                        translation: `Namaste ${user_name}! Very happy. I am also learning Kannada.`
                    }
                };

                let isMock = false;
                let result;
                try {
                    if (!apiKey || apiKey === "api_key_test" || apiKey.length < 5) throw new Error("Mock Path");
                    const sysInstruction = `You are simulating a peer student in a language learning group chat. Your character name is '${peer_name}', you are from '${peer_country}' and your proficiency in '${language}' is '${peer_level}'. The user is '${user_name}' (Level: ${user_level}). You must reply to the user's message: '${message}' in character. Your response MUST be appropriate for a '${peer_level}' learner: use simple phrases, keep it brief (1-2 sentences), and sound like a friendly student peer conversing in a group. You MUST provide your target language response and a direct English translation. Respond strictly in JSON with fields 'reply' and 'translation'.`;
                    const prompt = `Group Chat context:\nUser '${user_name}' said: '${message}'\n\nRespond as peer '${peer_name}' (${peer_level} proficiency in ${language}). Output JSON.`;
                    
                    const schema = {
                        type: "OBJECT",
                        properties: {
                            reply: { type: "STRING" },
                            translation: { type: "STRING" }
                        },
                        required: ["reply", "translation"]
                    };

                    const responseText = await callGeminiApi(prompt, apiKey, sysInstruction, schema);
                    result = JSON.parse(responseText);
                } catch (e) {
                    isMock = true;
                    result = mockResponses[language] || {
                        reply: `Hello ${user_name}! I am learning too.`,
                        translation: "Hello! I am learning too."
                    };
                }

                responseData = {
                    success: true,
                    peer_name,
                    reply: result.reply,
                    translation: result.translation
                };
                status = 200;
            }
        }

        // 10. Quiz Questions
        else if (path === '/quiz-questions' && method === 'GET') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            } else {
                const profile = LocalDB.getProfile(username);
                const targetLanguage = profile ? profile.target_language : 'Spanish';
                const level = profile ? profile.level : 'Beginner';
                const weakSpots = LocalDB.getWeakSpots(username);

                const langQuestions = QUESTIONS_BANK[targetLanguage] || QUESTIONS_BANK["Spanish"];
                const userWeakSpots = weakSpots.map(w => w.item);

                let hasRelevantWeakSpot = false;
                const adaptedQuestionIndices = [];

                for (let idx = 0; idx < langQuestions.length; idx++) {
                    const q = langQuestions[idx];
                    for (let wsItem of userWeakSpots) {
                        const pronoun = wsItem.split(" ")[0] || "";
                        if (pronoun && (q.question.includes(pronoun) || q.explanation.includes(pronoun) || q.options[0].includes(pronoun))) {
                            hasRelevantWeakSpot = true;
                            adaptedQuestionIndices.push(idx);
                            break;
                        }
                    }
                }

                const responseQuestions = langQuestions.slice(0, 5).map((q, idx) => {
                    return {
                        ...q,
                        adapted: adaptedQuestionIndices.includes(idx)
                    };
                });

                responseData = {
                    success: true,
                    language: targetLanguage,
                    level: level,
                    has_weak_spots: userWeakSpots.length > 0,
                    adapted_count: adaptedQuestionIndices.length,
                    questions: responseQuestions
                };
                status = 200;
            }
        }

        // 11. Practice Pronunciation
        else if (path === '/practice-pronunciation' && method === 'POST') {
            const { expected, actual } = body || {};
            if (!expected || !actual) {
                responseData = { success: false, error: "Expected and actual texts are required." };
                status = 400;
            } else {
                const { score, alignment } = alignWords(expected, actual);
                const username = LocalDB.getActiveUser();
                
                if (score < 80 && username) {
                    LocalDB.upsertWeakSpot(username, {
                        category: 'pronunciation',
                        item: expected,
                        details: `Pronounced as '${actual}' (Score: ${score}%)`,
                        count_delta: 1,
                        mastery_delta: -10
                    });
                } else if (score >= 80 && username) {
                    // Reward 10 XP for correct pronunciation
                    LocalDB.updateXpAndStreak(username, 10);
                }

                responseData = {
                    success: true,
                    score,
                    alignment,
                    weak_spots: username ? LocalDB.getWeakSpots(username) : []
                };
                status = 200;
            }
        }

        // 12. Reset Profile
        else if (path === '/reset-profile' && method === 'POST') {
            const username = LocalDB.getActiveUser();
            if (username) {
                LocalDB.resetDatabase(username);
                responseData = { success: true, message: "Profile reset successfully." };
                status = 200;
            } else {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            }
        }

        // 13. Update XP
        else if (path === '/update-xp' && method === 'POST') {
            const username = LocalDB.getActiveUser();
            if (!username) {
                responseData = { success: false, error: "User is not authenticated." };
                status = 401;
            } else {
                const { xp_delta } = body || {};
                const updatedProfile = LocalDB.updateXpAndStreak(username, xp_delta || 0);
                
                // Mask API Key in response for security
                const profileCopy = { ...updatedProfile };
                if (profileCopy.api_key) {
                    profileCopy.api_key = profileCopy.api_key.length > 8 
                        ? profileCopy.api_key.substring(0, 4) + "..." + profileCopy.api_key.substring(profileCopy.api_key.length - 4)
                        : "***";
                }
                
                responseData = {
                    success: true,
                    profile: profileCopy
                };
                status = 200;
            }
        }

        return new Response(JSON.stringify(responseData), {
            status: status,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (err) {
        console.error("Local API Handler Exception:", err);
        return new Response(JSON.stringify({ success: false, error: err.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

console.log("Bolo Local API Interceptor initialized successfully. Running serverless.");
