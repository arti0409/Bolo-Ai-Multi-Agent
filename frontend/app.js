// ==========================================================================
// Bolo Frontend Controller
// Handles Routing, Web Speech API, Dashboard Analytics, and Agent Waterfall logs
// ==========================================================================

const API_BASE = '/api';

// State Management
let state = {
    user: null, // Profile info
    currentLanguage: 'Bengali',
    currentLevel: 'Beginner',
    activeWeakSpotCategory: 'all',
    activeDashboardTab: 'home',
    activeGrammarSubtab: 'conjugation',
    activeVocabCategory: 'greetings',
    conversations: [],
    weakSpots: [],
    speechRecognition: null,
    isRecordingChat: false,
    isRecordingPractice: false,
    practiceTarget: '',
    practiceTranslation: '',
    speechRate: 1.0,
    activeScreen: 'onboarding-screen',
    
    // Gamification & Flashcards extension
    currentScenario: 'Casual Chat',
    flashcardIndex: 0,
    flashcardWords: []
};

// Language map for Web Speech API
const LANG_LOCALE_MAP = {
    'Bengali': 'bn-IN',
    'Tamil': 'ta-IN',
    'Hindi': 'hi-IN',
    'Telugu': 'te-IN',
    'Marathi': 'mr-IN',
    'Kannada': 'kn-IN',
    'Spanish': 'es-ES',
    'French': 'fr-FR',
    'German': 'de-DE',
    'English': 'en-US'
};

// Walkthrough Demo Data for each language
const DEMO_DATA = {
    'Bengali': {
        title: 'Bengali (বাংলা) Demo Walkthrough',
        subtitle: 'Multi-Agent Adaptive Dialogue & Pronunciation Practice',
        video: 'assets/bengali_demo.webp',
        desc: 'Watch the Bengali tutoring session in action. The lesson adapts in real-time, matching the student\'s Beginner level. When the student makes a grammatical error in verb conjugation, the Evaluation Agent catches it immediately and updates their learning memory.',
        steps: [
            'Student starts a Bengali conversation lesson.',
            'Tutor Agent suggests greetings like "Ami bhalo achi" (I am well).',
            'Evaluation Agent aligns the audio confidence and checks grammar conjugations.',
            'Memory Agent logs the weak spots and adjusts the mastery levels.'
        ]
    },
    'Tamil': {
        title: 'Tamil (தமிழ்) Demo Walkthrough',
        subtitle: 'Subject-Verb Conjugation Suffix Agreement',
        video: 'assets/tamil_demo.webp',
        desc: 'Watch the Tamil tutoring session in action. The student practices conversational dialogue. The tutor guides the student with contextual English translations and pronounces sentences using Speech Synthesis.',
        steps: [
            'Student enters the Tamil Lesson Space.',
            'Sends a sentence to practice greetings.',
            'Tutor Agent responds with grammatical notes on first-person suffixes.',
            'Mistakes are highlighted on the evaluation card and saved as weak spots.'
        ]
    },
    'Hindi': {
        title: 'Hindi (हिंदी) Demo Walkthrough',
        subtitle: 'Pronoun-Verb Copula Agreement',
        video: 'assets/hindi_demo.webp',
        desc: 'Watch the Hindi tutoring session in action. The multi-agent pipeline analyzes responses to verify that pronouns correctly pair with the auxiliary verbs (e.g. "मैं" with "हूँ"). Weak spots are saved dynamically to review in future turns.',
        steps: [
            'Student onboards and selects Hindi.',
            'Sentences are evaluated word-by-word.',
            'Correction card breaks down grammatical agreements.',
            'Memory Agent flags conjugation weak spots on the main dashboard.'
        ]
    },
    'Telugu': {
        title: 'Telugu (తెలుగు) Demo Walkthrough',
        subtitle: 'First-Person Auxiliary Agreement ("నేను" with "ఉన్నాను")',
        video: 'assets/telugu_demo.webp',
        desc: 'Watch the Telugu tutoring session in action. The evaluation agent flags conjugation errors like "Nenu kshemamga undi" (correct form should use the first-person suffix "unnanu"), helping the learner master regional verb agreements.',
        steps: [
            'Student initiates dialogue in Telugu.',
            'Incorrect auxiliary endings are highlighted.',
            'Evaluation Agent provides detailed corrections for subject-agreement rules.',
            'Memory Agent persists Telugu conjugation cards in the dashboard weak spots.'
        ]
    },
    'Marathi': {
        title: 'Marathi (मराठी) Demo Walkthrough',
        subtitle: 'First-Person Copula Agreement ("मी" with "आहे")',
        video: 'assets/marathi_demo.webp',
        desc: 'Watch the Marathi tutoring session in action. The demo guides the student through everyday conversations. It shows how the Evaluation Agent flags incorrect copula usages (e.g., using "आहेत" instead of "आहे" with "मी").',
        steps: [
            'Student converses with the Marathi Tutor Agent.',
            'Copula agreement rules are analyzed in real-time.',
            'Mistakes in auxiliary verb endings trigger corrective alerts.',
            'Mastery levels start low and improve as the student gets them right.'
        ]
    },
    'Kannada': {
        title: 'Kannada (ಕನ್ನಡ) Demo Walkthrough',
        subtitle: 'Subject-Verb Suffix Agreement ("ನಾನು" with "-ಇದ್ದೇನೆ")',
        video: 'assets/kannada_demo.webp',
        desc: 'Watch the Kannada tutoring session in action. The multi-agent workspace traces show exactly how the Orchestrator distributes the workload to evaluate the student\'s Kannada responses and record grammatical weak spots.',
        steps: [
            'Student enters Kannada conversational lesson.',
            'Tutor prompts for greetings and responses.',
            'Incorrect pronominal suffixes trigger detailed grammar cards.',
            'Agent traces display logs of active agent handoffs in the workspace.'
        ]
    },
    'Spanish': {
        title: 'Spanish (Español) Demo Walkthrough',
        subtitle: 'Copula Verbs & Gender Agreement',
        video: 'assets/spanish_demo.webp',
        desc: 'Watch the Spanish tutoring session in action. The student practices conversational sentences. The Evaluation Agent monitors first-person conjugation rules (e.g. using "estoy" instead of "ser" or "estar" infinitive).',
        steps: [
            'Student starts Spanish dialogue practice.',
            'Tutor Agent responds with vocabulary tips about travel and hobbies.',
            'Evaluation Agent highlights subject-copula conjugation mistakes.',
            'Memory Agent logs the verb conjugation cards in the weak spots.'
        ]
    },
    'French': {
        title: 'French (Français) Demo Walkthrough',
        subtitle: 'Subject-Verb Conjugation Agreement',
        video: 'assets/french_demo.webp',
        desc: 'Watch the French tutoring session in action. The lesson adapts to the user\'s level. The evaluation module identifies auxiliary mismatches like "je es" (should be "je suis"), highlighting the error in real-time.',
        steps: [
            'Student initiates a French greeting exchange.',
            'Tutor Agent replies and suggests basic vocabulary for food and leisure.',
            'Evaluation Agent highlights pronoun-verb conjugation mistakes.',
            'Memory Agent logs these weak spots to focus on in future conversations.'
        ]
    },
    'German': {
        title: 'German (Deutsch) Demo Walkthrough',
        subtitle: 'Verb-Second Word Order Rule',
        video: 'assets/german_demo.webp',
        desc: 'Watch the German tutoring session in action. It covers standard word order, noun capitalization, and copula conjugation (e.g. "ich bin" vs "ich bist"). Nouns are flagged if the capitalization rule is violated.',
        steps: [
            'Student starts a conversation in German.',
            'Tutor Agent uses common words like "Essen" or "Reisen".',
            'Evaluation Agent checks if the verb is placed in the second position.',
            'Memory Agent logs grammatical weak spots on the main dashboard.'
        ]
    },
    'English': {
        title: 'English Demo Walkthrough',
        subtitle: 'Adaptive Dialogue & Copula Verb Conjugation',
        video: 'assets/english_demo.webp',
        desc: 'Watch the English tutoring session in action. The student practices basic expressions. The Evaluation Agent checks subject-verb agreement (e.g., "I am" vs. "I is") and standard article usage (e.g., "a" vs. "an").',
        steps: [
            'Student initiates conversation in English.',
            'Tutor Agent suggests greetings like "I am doing well".',
            'Evaluation Agent flags copula errors and article misuses.',
            'Memory Agent updates mastery levels in the weak spots panel.'
        ]
    }
};

// Initial setup on load
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
    initSpeechRecognition();
});

// Fetch Profile and Dashboard data to determine correct screen
async function initApp() {
    try {
        const authResponse = await fetch(`${API_BASE}/auth/status`);
        const authData = await authResponse.json();
        
        if (authData.success && authData.authenticated) {
            const response = await fetch(`${API_BASE}/dashboard-data`);
            const data = await response.json();
            
            if (data.success && data.onboarded) {
                state.user = data.profile;
                state.currentLanguage = data.profile.target_language;
                state.currentLevel = data.profile.level;
                state.conversations = data.conversations || [];
                state.weakSpots = data.weak_spots || [];
                
                // Sync quick language selector in header
                const quickSelect = document.getElementById('quick-lang-select');
                if (quickSelect) {
                    let optionExists = false;
                    for (let i = 0; i < quickSelect.options.length; i++) {
                        if (quickSelect.options[i].value === data.profile.target_language) {
                            optionExists = true;
                            break;
                        }
                    }
                    if (!optionExists) {
                        const newOpt = document.createElement('option');
                        newOpt.value = data.profile.target_language;
                        newOpt.innerText = data.profile.target_language;
                        quickSelect.insertBefore(newOpt, quickSelect.lastElementChild);
                    }
                    quickSelect.value = data.profile.target_language;
                }
                
                updateProfileBadges();
                renderDashboard();
                switchScreen('dashboard-screen');
            } else {
                switchScreen('onboarding-screen');
            }
        } else {
            switchScreen('auth-screen');
        }
    } catch (err) {
        console.error("Initialization error:", err);
        switchScreen('auth-screen'); // Fallback to auth screen
    }
}

// Setup all DOM event bindings
function setupEventListeners() {
    // Auth Toggles
    const showSignupBtn = document.getElementById('show-signup-btn');
    if (showSignupBtn) {
        showSignupBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('login-container').style.display = 'none';
            document.getElementById('signup-container').style.display = 'block';
        });
    }

    const showLoginBtn = document.getElementById('show-login-btn');
    if (showLoginBtn) {
        showLoginBtn.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('signup-container').style.display = 'none';
            document.getElementById('login-container').style.display = 'block';
        });
    }

    // Login Form Submit
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;
            
            try {
                const response = await fetch(`${API_BASE}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                const data = await response.json();
                if (data.success) {
                    await initApp();
                } else {
                    alert(`Login failed: ${data.error}`);
                }
            } catch (err) {
                console.error(err);
                alert("Login error.");
            }
        });
    }

    // Signup Form Submit
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('signup-username').value;
            const password = document.getElementById('signup-password').value;
            
            try {
                const response = await fetch(`${API_BASE}/auth/signup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                const data = await response.json();
                if (data.success) {
                    await initApp();
                } else {
                    alert(`Signup failed: ${data.error}`);
                }
            } catch (err) {
                console.error(err);
                alert("Signup error.");
            }
        });
    }

    // Sign Out Button
    const signoutBtn = document.getElementById('nav-signout-btn');
    if (signoutBtn) {
        signoutBtn.addEventListener('click', async () => {
            try {
                const response = await fetch(`${API_BASE}/auth/signout`, {
                    method: 'POST'
                });
                const data = await response.json();
                if (data.success) {
                    state.user = null;
                    state.conversations = [];
                    state.weakSpots = [];
                    // Clear UI
                    document.getElementById('chat-messages').innerHTML = '';
                    
                    // Reset auth screen forms to default (show login, hide signup)
                    document.getElementById('login-container').style.display = 'block';
                    document.getElementById('signup-container').style.display = 'none';
                    
                    switchScreen('auth-screen');
                }
            } catch (err) {
                console.error(err);
            }
        });
    }

    // Onboarding Form Submit
    const onboardingForm = document.getElementById('onboarding-form');
    if (onboardingForm) {
        onboardingForm.addEventListener('submit', handleOnboarding);
        
        // Show/hide custom language input box based on radio selection
        const langRadios = document.querySelectorAll('input[name="language"]');
        const customLangContainer = document.getElementById('custom-language-container');
        langRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.value === 'custom') {
                    customLangContainer.style.display = 'block';
                    const customInput = document.getElementById('custom-language-input');
                    if (customInput) customInput.focus();
                } else {
                    customLangContainer.style.display = 'none';
                }
            });
        });
    }

    // Navigation triggers
    document.getElementById('start-lesson-btn').addEventListener('click', enterLessonSpace);
    document.getElementById('back-to-dashboard-btn').addEventListener('click', exitLessonSpace);
    
    // Chat Triggers
    document.getElementById('chat-send-btn').addEventListener('click', sendChatMessage);
    document.getElementById('chat-text-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });
    document.getElementById('chat-mic-btn').addEventListener('click', toggleChatVoiceInput);

    // Profile settings
    document.getElementById('nav-settings-btn').addEventListener('click', openSettingsModal);
    document.getElementById('close-settings-modal').addEventListener('click', () => closeModal('settings-modal'));
    document.getElementById('settings-form').addEventListener('submit', saveSettings);
    document.getElementById('reset-profile-btn').addEventListener('click', handleResetProfile);
    document.getElementById('cancel-reset-btn').addEventListener('click', () => closeModal('confirm-reset-modal'));
    document.getElementById('execute-reset-btn').addEventListener('click', executeProfileReset);

    // Demo Walkthrough Modals
    document.getElementById('open-demo-onboarding-btn').addEventListener('click', openDemoModal);
    document.getElementById('nav-demo-btn').addEventListener('click', openDemoModal);
    document.getElementById('close-demo-modal').addEventListener('click', () => closeModal('demo-modal'));

    const demoTabs = document.querySelectorAll('.demo-tab-btn');
    demoTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            demoTabs.forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            const lang = e.target.getAttribute('data-lang');
            switchDemoLanguage(lang);
        });
    });

    // Pronunciation Practice Modal triggers
    document.getElementById('close-pronunciation-modal').addEventListener('click', () => closeModal('pronunciation-modal'));
    document.getElementById('practice-mic-btn').addEventListener('click', togglePracticeVoiceInput);
    document.getElementById('practice-listen-btn').addEventListener('click', () => {
        speakText(state.practiceTarget, state.currentLanguage);
    });

    // Weak Spot Category Filter tabs
    const tabs = document.querySelectorAll('.ws-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            tabs.forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            state.activeWeakSpotCategory = e.target.getAttribute('data-cat');
            renderWeakSpots();
        });
    });

    // Quiz Triggers
    document.getElementById('start-quiz-btn').addEventListener('click', startQuiz);
    document.getElementById('quiz-exit-btn').addEventListener('click', () => {
        switchScreen('dashboard-screen');
        initApp();
    });
    document.getElementById('quiz-next-btn').addEventListener('click', nextQuizQuestion);
    document.getElementById('quiz-restart-btn').addEventListener('click', startQuiz);
    document.getElementById('quiz-finish-return-btn').addEventListener('click', () => {
        switchScreen('dashboard-screen');
        initApp();
    });

    // Dashboard Navigation Tab Triggers
    const dashTabs = document.querySelectorAll('.dash-tab');
    dashTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            dashTabs.forEach(t => t.classList.remove('active'));
            
            const targetBtn = e.target.closest('.dash-tab');
            targetBtn.classList.add('active');
            
            const activeTab = targetBtn.getAttribute('data-tab');
            state.activeDashboardTab = activeTab;
            
            // Switch content panels
            document.querySelectorAll('.dash-tab-content').forEach(content => {
                content.classList.remove('active');
                content.style.display = 'none';
            });
            
            const activeContent = document.getElementById(`dash-${activeTab}-tab-content`);
            activeContent.style.display = 'block';
            setTimeout(() => activeContent.classList.add('active'), 50);
            
            // Render specific components on tab enter
            if (activeTab === 'grammar') {
                renderGrammarLibrary();
            } else if (activeTab === 'vocabulary') {
                renderVocabularyHub();
            } else if (activeTab === 'peer-chat') {
                renderPeerChatLounge();
            }
        });
    });

    // Grammar Library Subtab Triggers
    const grammarSubtabs = document.querySelectorAll('.grammar-subtab');
    grammarSubtabs.forEach(subtab => {
        subtab.addEventListener('click', (e) => {
            grammarSubtabs.forEach(s => s.classList.remove('active'));
            e.target.classList.add('active');
            state.activeGrammarSubtab = e.target.getAttribute('data-subtab');
            renderGrammarLibrary();
        });
    });

    // Vocabulary Hub Category Triggers
    const vocabCatBtns = document.querySelectorAll('.vocab-cat-btn');
    vocabCatBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            vocabCatBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            state.activeVocabCategory = e.target.getAttribute('data-cat');
            renderVocabularyHub();
        });
    });

    // Quick Language Selector
    const quickLangSelect = document.getElementById('quick-lang-select');
    if (quickLangSelect) {
        quickLangSelect.addEventListener('change', async (e) => {
            let newLang = e.target.value;
            if (newLang === 'custom_lang') {
                const enteredLang = prompt("Which target language would you like to learn?");
                if (!enteredLang || enteredLang.trim() === "") {
                    // Reset selection to current language
                    quickLangSelect.value = state.currentLanguage;
                    return;
                }
                newLang = enteredLang.trim();
                
                // Add the custom option dynamically if it doesn't exist
                let optionExists = false;
                for (let i = 0; i < quickLangSelect.options.length; i++) {
                    if (quickLangSelect.options[i].value === newLang) {
                        optionExists = true;
                        break;
                    }
                }
                if (!optionExists) {
                    const newOpt = document.createElement('option');
                    newOpt.value = newLang;
                    newOpt.innerText = newLang;
                    quickLangSelect.insertBefore(newOpt, quickLangSelect.lastElementChild);
                }
                quickLangSelect.value = newLang;
            }

            try {
                const response = await fetch(`${API_BASE}/change-language`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ target_language: newLang })
                });
                const data = await response.json();
                if (data.success) {
                    state.currentLanguage = newLang;
                    
                    // Clear messages
                    document.getElementById('chat-messages').innerHTML = '';
                    document.getElementById('chat-title-text').innerText = `Conversing in ${newLang}`;
                    
                    // Switch to Home tab
                    const homeTabBtn = document.querySelector('.dash-tab[data-tab="home"]');
                    if (homeTabBtn) homeTabBtn.click();
                    
                    await initApp();
                } else {
                    alert(`Failed to change language: ${data.error}`);
                    // Revert to old language
                    quickLangSelect.value = state.currentLanguage;
                }
            } catch (err) {
                console.error(err);
                alert("Server error while changing language.");
                quickLangSelect.value = state.currentLanguage;
            }
        });
    }

    // Speech Speed rate controls
    const speechRateSlider = document.getElementById('speech-rate-slider');
    if (speechRateSlider) {
        speechRateSlider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value).toFixed(1);
            document.getElementById('speech-rate-value').innerText = `${val}x`;
            state.speechRate = parseFloat(e.target.value);
        });
    }

    // Voice Call trigger buttons
    const dashCallBtn = document.getElementById('dash-voice-call-btn');
    if (dashCallBtn) {
        dashCallBtn.addEventListener('click', startVoiceCallSession);
    }
    
    const chatCallBtn = document.getElementById('chat-voice-call-btn');
    if (chatCallBtn) {
        chatCallBtn.addEventListener('click', startVoiceCallSession);
    }

    const endCallBtn = document.getElementById('call-end-btn');
    if (endCallBtn) {
        endCallBtn.addEventListener('click', endVoiceCallSession);
    }

    const muteCallBtn = document.getElementById('call-mute-btn');
    if (muteCallBtn) {
        muteCallBtn.addEventListener('click', toggleCallMute);
    }

    const transCallBtn = document.getElementById('call-translate-toggle');
    if (transCallBtn) {
        transCallBtn.addEventListener('click', toggleCallTranslation);
    }

    // Scenario Select listener
    const scenarioSelect = document.getElementById('scenario-select');
    if (scenarioSelect) {
        scenarioSelect.addEventListener('change', (e) => {
            state.currentScenario = e.target.value;
            const badge = document.getElementById('chat-scenario-badge');
            if (badge) {
                badge.innerText = `Scenario: ${state.currentScenario}`;
            }
        });
    }

    // Flashcard clicking (3D flipping)
    const cardEl = document.getElementById('flashcard-element');
    if (cardEl) {
        cardEl.addEventListener('click', () => {
            cardEl.classList.toggle('flipped');
        });
    }

    // Flashcard Prev / Next / Listen / Master triggers
    const prevBtn = document.getElementById('flashcard-prev-btn');
    if (prevBtn) {
        prevBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            navigateFlashcards(-1);
        });
    }

    const nextBtn = document.getElementById('flashcard-next-btn');
    if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            navigateFlashcards(1);
        });
    }

    const ttsBtn = document.getElementById('flashcard-tts-btn');
    if (ttsBtn) {
        ttsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (state.flashcardWords.length > 0) {
                const wordObj = state.flashcardWords[state.flashcardIndex];
                if (wordObj) {
                    speakText(wordObj.word || wordObj.target, state.currentLanguage);
                }
            }
        });
    }

    const masterBtn = document.getElementById('flashcard-master-btn');
    if (masterBtn) {
        masterBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            await markFlashcardMastered();
        });
    }
}

// --------------------------------------------------------------------------
// Navigation & Router
// --------------------------------------------------------------------------
function switchScreen(screenId) {
    state.activeScreen = screenId;
    const screens = document.querySelectorAll('.screen');
    screens.forEach(s => {
        s.classList.remove('active');
        s.style.display = 'none';
    });
    
    const activeScreen = document.getElementById(screenId);
    activeScreen.style.display = 'block';
    // Small timeout to allow transition to trigger
    setTimeout(() => {
        activeScreen.classList.add('active');
    }, 50);
}

function updateProfileBadges() {
    document.getElementById('dashboard-welcome').innerText = `Hello, ${state.user.name}!`;
    document.getElementById('active-lang-badge').innerText = state.currentLanguage;
    document.getElementById('active-level-badge').innerText = state.currentLevel;
    document.getElementById('chat-title-text').innerText = `Conversing in ${state.currentLanguage}`;
    
    // Sync Gamification widgets
    const streak = state.user.streak_count !== undefined ? state.user.streak_count : 1;
    const xp = state.user.xp_score !== undefined ? state.user.xp_score : 0;
    const goal = state.user.daily_xp_goal !== undefined ? state.user.daily_xp_goal : 50;
    
    const streakEl = document.getElementById('streak-count');
    const ratioEl = document.getElementById('xp-ratio');
    const barEl = document.getElementById('xp-bar-fill');
    
    if (streakEl) streakEl.innerText = streak;
    if (ratioEl) ratioEl.innerText = `${xp} / ${goal} XP`;
    if (barEl) {
        const pct = Math.min(100, Math.round((xp / goal) * 100));
        barEl.style.width = `${pct}%`;
    }
}

// --------------------------------------------------------------------------
// Onboarding & Settings
// --------------------------------------------------------------------------
async function handleOnboarding(e) {
    e.preventDefault();
    const name = document.getElementById('user-name-input').value;
    let target_language = document.querySelector('input[name="language"]:checked').value;
    if (target_language === 'custom') {
        const customInput = document.getElementById('custom-language-input');
        if (!customInput || customInput.value.trim() === "") {
            alert("Please enter the name of the custom language you want to learn.");
            return;
        }
        target_language = customInput.value.trim();
    }
    const level = document.getElementById('level-select').value;
    const api_key = document.getElementById('api-key-input').value;

    const btn = document.getElementById('onboard-submit-btn');
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Initializing...`;

    try {
        const response = await fetch(`${API_BASE}/onboard`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, target_language, level, api_key })
        });
        const data = await response.json();
        
        if (data.success) {
            // Load dashboard
            await initApp();
        } else {
            alert(`Onboarding failed: ${data.error}`);
            btn.disabled = false;
            btn.innerHTML = `Start Learning <i class="fa-solid fa-arrow-right"></i>`;
        }
    } catch (err) {
        console.error(err);
        alert("Server communication error during setup.");
        btn.disabled = false;
        btn.innerHTML = `Start Learning <i class="fa-solid fa-arrow-right"></i>`;
    }
}

function openSettingsModal() {
    document.getElementById('settings-name-input').value = state.user.name;
    document.getElementById('settings-level-select').value = state.user.level;
    document.getElementById('settings-api-key-input').value = '';
    document.getElementById('settings-modal').classList.add('active');
}

async function saveSettings(e) {
    e.preventDefault();
    const name = document.getElementById('settings-name-input').value;
    const level = document.getElementById('settings-level-select').value;
    const api_key = document.getElementById('settings-api-key-input').value;

    try {
        const response = await fetch(`${API_BASE}/onboard`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                name, 
                target_language: state.currentLanguage, 
                level, 
                api_key: api_key || undefined // Send undefined if empty to keep old
            })
        });
        const data = await response.json();
        
        if (data.success) {
            closeModal('settings-modal');
            await initApp();
        } else {
            alert(`Failed to save settings: ${data.error}`);
        }
    } catch (err) {
        console.error(err);
        alert("Server communication error.");
    }
}

function handleResetProfile() {
    document.getElementById('confirm-reset-modal').classList.add('active');
}

async function executeProfileReset() {
    try {
        const response = await fetch(`${API_BASE}/reset-profile`, { method: 'POST' });
        const data = await response.json();
        if (data.success) {
            state.user = null;
            closeModal('confirm-reset-modal');
            switchScreen('onboarding-screen');
        }
    } catch (err) {
        console.error(err);
        alert("Server communication error during reset.");
    }
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
    // Stop recording if active when modal closes
    if (state.isRecordingPractice) {
        stopSpeechRecognition();
        state.isRecordingPractice = false;
    }
}

// --------------------------------------------------------------------------
// Demo Walkthrough Modal Logic
// --------------------------------------------------------------------------
function openDemoModal() {
    switchDemoLanguage('Bengali'); // Default to Bengali
    const demoTabs = document.querySelectorAll('.demo-tab-btn');
    demoTabs.forEach(t => {
        if (t.getAttribute('data-lang') === 'Bengali') t.classList.add('active');
        else t.classList.remove('active');
    });
    document.getElementById('demo-modal').classList.add('active');
}

function switchDemoLanguage(lang) {
    const data = DEMO_DATA[lang];
    if (!data) return;

    document.getElementById('demo-video-element').src = data.video;
    document.getElementById('demo-lang-title').innerText = data.title;
    document.getElementById('demo-subtitle').innerText = data.subtitle;
    document.getElementById('demo-description').innerText = data.desc;

    const stepsContainer = document.getElementById('demo-steps-container');
    stepsContainer.innerHTML = '';

    data.steps.forEach((step, idx) => {
        const stepDiv = document.createElement('div');
        stepDiv.className = 'demo-flow-step';
        stepDiv.innerHTML = `
            <span class="demo-step-num">${idx + 1}</span>
            <p style="color: var(--text-muted);">${step}</p>
        `;
        stepsContainer.appendChild(stepDiv);
    });
}

// --------------------------------------------------------------------------
// Dashboard Rendering
// --------------------------------------------------------------------------
function renderDashboard() {
    // 1. Stats
    document.getElementById('stat-sessions').innerText = state.conversations.length;
    document.getElementById('stat-weak-spots').innerText = state.weakSpots.length;
    
    // Compute accuracy score from grammar evaluations
    const evaluatedturns = state.conversations.filter(c => c.sender === 'tutor' && c.feedback !== "Starting a fresh language journey!");
    if (evaluatedturns.length > 0) {
        const correctTurns = evaluatedturns.filter(c => !c.correction).length;
        const accuracy = Math.round((correctTurns / evaluatedturns.length) * 100);
        document.getElementById('stat-accuracy').innerText = `${accuracy}%`;
    } else {
        document.getElementById('stat-accuracy').innerText = `100%`;
    }
    
    // 2. Render Weak Spots & Language Examples
    renderWeakSpots();
    renderLanguageExamples();
    
    // 3. Conversations Timeline
    const container = document.getElementById('conversations-history');
    container.innerHTML = '';
    
    if (state.conversations.length === 0) {
        container.innerHTML = `<div class="empty-state">No conversation history yet. Start a lesson to begin.</div>`;
        return;
    }
    
    // Render last 10 messages for preview
    const recent = state.conversations.slice(-10);
    recent.forEach(msg => {
        const item = document.createElement('div');
        item.className = 'timeline-item';
        
        const timeStr = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '';
        const senderLabel = msg.sender === 'user' ? 'You' : 'Bolo (Tutor)';
        
        let evalHtml = '';
        if (msg.sender === 'tutor' && msg.feedback && msg.feedback !== "Starting a fresh language journey!") {
            const isCorrect = !msg.correction;
            evalHtml = `<span class="timeline-eval-badge ${isCorrect ? 'correct' : 'incorrect'}">
                <i class="fa-solid ${isCorrect ? 'fa-check' : 'fa-circle-exclamation'}"></i> 
                ${isCorrect ? 'Correct grammar in user reply' : 'Correction provided'}
            </span>`;
        }
        
        item.innerHTML = `
            <div class="timeline-meta">
                <span><strong>${senderLabel}</strong> &bull; ${timeStr}</span>
                ${evalHtml}
            </div>
            <p class="timeline-bubble-text">${msg.text}</p>
            ${msg.translation ? `<p class="timeline-trans">${msg.translation}</p>` : ''}
        `;
        container.appendChild(item);
    });
    // Scroll dashboard timeline to bottom
    container.scrollTop = container.scrollHeight;
}

function renderWeakSpots() {
    const list = document.getElementById('weak-spots-list');
    list.innerHTML = '';
    
    const filtered = state.weakSpots.filter(ws => {
        if (state.activeWeakSpotCategory === 'all') return true;
        return ws.category.toLowerCase() === state.activeWeakSpotCategory.toLowerCase();
    });
    
    if (filtered.length === 0) {
        list.innerHTML = `<div class="empty-state">No active weak spots in this category! Keep speaking.</div>`;
        return;
    }
    
    filtered.forEach(ws => {
        const item = document.createElement('div');
        item.className = 'weak-spot-item';
        
        // Setup mastery style
        let masteryClass = 'low';
        if (ws.mastery_score >= 70) masteryClass = 'correct';
        else if (ws.mastery_score >= 50) masteryClass = 'mid';
        
        item.innerHTML = `
            <div class="ws-left">
                <span class="ws-name">${ws.item}</span>
                <span class="ws-details">${ws.details || 'Review requested'}</span>
            </div>
            <div class="ws-right">
                <span class="ws-badge ${ws.category.toLowerCase()}">${ws.category}</span>
                <span class="ws-mastery ${masteryClass}">Mastery: ${ws.mastery_score}%</span>
            </div>
        `;
        list.appendChild(item);
    });
}

// --------------------------------------------------------------------------
// Lesson Space (Chat & Inspector)
// --------------------------------------------------------------------------
function enterLessonSpace() {
    switchScreen('lesson-screen');
    renderChatMessages();
    
    // Clear logs panel for fresh start
    document.getElementById('agent-waterfall-logs').innerHTML = `<div class="empty-state">Waiting for message input to initiate agent cascade...</div>`;
}

function exitLessonSpace() {
    // Cancel any active speech synthesis
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
    initApp(); // Refresh dashboard data
}

function renderChatMessages() {
    const container = document.getElementById('chat-messages');
    container.innerHTML = '';
    
    if (state.conversations.length === 0) return;
    
    state.conversations.forEach((msg, idx) => {
        const wrapper = document.createElement('div');
        wrapper.className = `msg-bubble-wrapper ${msg.sender}`;
        
        let subToolsHtml = '';
        let translationHtml = '';
        let correctionsHtml = '';
        
        if (msg.sender === 'tutor') {
            // Read-aloud and Pronunciation practice options
            subToolsHtml = `
                <div class="tutor-actions">
                    <button class="btn-bubble-tool" onclick="speakText('${msg.text.replace(/'/g, "\\'")}', '${state.currentLanguage}')"><i class="fa-solid fa-volume-high"></i> Speak</button>
                    ${msg.translation ? `<button class="btn-bubble-tool toggle-trans-btn" onclick="toggleTranslation(this)"><i class="fa-solid fa-language"></i> Translate</button>` : ''}
                    <button class="btn-bubble-tool" onclick="openPronunciationModal('${msg.text.replace(/'/g, "\\'")}', '${msg.translation ? msg.translation.replace(/'/g, "\\'") : ''}')"><i class="fa-solid fa-circle-play"></i> Practice</button>
                </div>
            `;
            if (msg.translation) {
                translationHtml = `<p class="msg-trans" style="display:none;">${msg.translation}</p>`;
            }
        } else {
            // Check if there was a grammar correction associated with the user's turn
            // In our database structure, the correction details are saved in the TUTOR's subsequent message row.
            // Let's look at the next message in conversations if it has correction feedback.
            const nextMsg = state.conversations[idx + 1];
            if (nextMsg && nextMsg.sender === 'tutor' && nextMsg.feedback && nextMsg.feedback !== "Starting a fresh language journey!") {
                if (nextMsg.correction) {
                    correctionsHtml = `
                        <div class="msg-correction-card">
                            <div class="corr-title"><i class="fa-solid fa-triangle-exclamation"></i> Correction Panel</div>
                            <div class="corr-bad">Spoken: <s>${msg.text}</s></div>
                            <div class="corr-good">Suggested: ${nextMsg.correction}</div>
                            <div class="corr-explain">Tip: ${nextMsg.feedback}</div>
                        </div>
                    `;
                }
            }
        }
        
        wrapper.innerHTML = `
            <div class="msg-bubble">
                <p class="msg-text">${msg.text}</p>
                ${translationHtml}
            </div>
            ${subToolsHtml}
            ${correctionsHtml}
        `;
        
        container.appendChild(wrapper);
    });
    
    // Auto Scroll to bottom
    container.scrollTop = container.scrollHeight;
}

function toggleTranslation(btn) {
    const bubble = btn.closest('.msg-bubble-wrapper');
    const trans = bubble.querySelector('.msg-trans');
    if (trans) {
        if (trans.style.display === 'none') {
            trans.style.display = 'block';
            btn.innerHTML = `<i class="fa-solid fa-eye-slash"></i> Hide Trans`;
        } else {
            trans.style.display = 'none';
            btn.innerHTML = `<i class="fa-solid fa-language"></i> Translate`;
        }
    }
}

// Send Message Flow
async function sendChatMessage() {
    const input = document.getElementById('chat-text-input');
    const text = input.value.trim();
    if (!text) return;
    
    input.value = '';
    
    // 1. Immediately render User message locally
    const container = document.getElementById('chat-messages');
    const userWrapper = document.createElement('div');
    userWrapper.className = 'msg-bubble-wrapper user';
    userWrapper.innerHTML = `<div class="msg-bubble"><p class="msg-text">${text}</p></div>`;
    container.appendChild(userWrapper);
    container.scrollTop = container.scrollHeight;
    
    // 2. Render typing indicator
    const typingWrapper = document.createElement('div');
    typingWrapper.className = 'msg-bubble-wrapper tutor typing-indicator-wrapper';
    typingWrapper.innerHTML = `
        <div class="tutor-typing">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
        </div>
    `;
    container.appendChild(typingWrapper);
    container.scrollTop = container.scrollHeight;

    // 3. Clear logs panel and show loading
    const logContainer = document.getElementById('agent-waterfall-logs');
    logContainer.innerHTML = `<div class="empty-state"><i class="fa-solid fa-gear fa-spin"></i> Agent Orchestrator initiating waterfall cascade...</div>`;

    try {
        // Send request to Flask
        const response = await fetch(`${API_BASE}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                message: text,
                scenario: state.currentScenario
            })
        });
        const data = await response.json();
        
        // Remove typing indicator
        const typing = container.querySelector('.typing-indicator-wrapper');
        if (typing) typing.remove();
        
        if (data.success) {
            // Locally increment XP by +5
            if (state.user) {
                state.user.xp_score = (state.user.xp_score || 0) + 5;
                updateProfileBadges();
            }
            
            // Add tutor reply to state
            // Re-fetch all conversations and weak spots to keep in sync
            state.conversations.push({
                sender: 'user',
                text: text
            });
            
            const tutorMsg = {
                sender: 'tutor',
                text: data.tutor_reply.reply_target_language,
                translation: data.tutor_reply.reply_english_translation,
                correction: data.evaluation.is_correct ? null : data.evaluation.suggested_correction,
                feedback: data.evaluation.feedback
            };
            state.conversations.push(tutorMsg);
            
            if (data.weak_spots) {
                state.weakSpots = data.weak_spots;
            }
            
            // Re-render chat
            renderChatMessages();
            
            // Speak tutor response if enabled
            if (document.getElementById('voice-synthesis-toggle').checked) {
                speakText(tutorMsg.text, state.currentLanguage);
            } else {
                // If TTS is disabled but Hands-free is enabled, start listening immediately
                const handsFree = document.getElementById('hands-free-toggle');
                if (handsFree && handsFree.checked) {
                    setTimeout(() => {
                        if (!state.isRecordingChat && !state.isRecordingPractice) {
                            toggleChatVoiceInput();
                        }
                    }, 500);
                }
            }
            
            // Render Agent Logs
            renderAgentLogs(data.logs);
            
        } else {
            logContainer.innerHTML = `<div class="empty-state"><i class="fa-solid fa-circle-xmark" style="color:var(--color-danger);"></i> Error in Agent Pipeline: ${data.error}</div>`;
            alert(`Error: ${data.error}`);
        }
    } catch (err) {
        console.error(err);
        const typing = container.querySelector('.typing-indicator-wrapper');
        if (typing) typing.remove();
        alert("Server communication error.");
    }
}

// --------------------------------------------------------------------------
// Multi-Agent Waterfall Logs Inspector
// --------------------------------------------------------------------------
function renderAgentLogs(logs) {
    const container = document.getElementById('agent-waterfall-logs');
    container.innerHTML = '';
    
    if (!logs || logs.length === 0) {
        container.innerHTML = `<div class="empty-state">No agent traces recorded.</div>`;
        return;
    }
    
    logs.forEach((log, index) => {
        const step = document.createElement('div');
        const agentNameLower = log.agent.toLowerCase();
        
        let agentClass = 'orchestrator';
        if (agentNameLower.includes('evaluator')) agentClass = 'evaluator';
        else if (agentNameLower.includes('memory')) agentClass = 'memory';
        else if (agentNameLower.includes('tutor')) agentClass = 'tutor';
        
        step.className = `waterfall-step ${agentClass}`;
        step.style.animationDelay = `${index * 0.15}s`;
        
        const detailsId = `step-details-${index}`;
        
        step.innerHTML = `
            <div class="step-header" onclick="toggleLogDetails('${detailsId}')">
                <span class="agent-label">
                    <span class="agent-dot"></span>
                    ${log.agent}
                </span>
                <span class="step-time">${log.time} <i class="fa-solid fa-chevron-down"></i></span>
            </div>
            <div class="step-summary">${log.message}</div>
            <div id="${detailsId}" class="step-details">
                ${log.data ? `
                    <h5>Internal Execution Payload</h5>
                    <pre>${JSON.stringify(log.data, null, 2)}</pre>
                ` : '<h5>No internal payload data</h5>'}
            </div>
        `;
        
        container.appendChild(step);
    });
}

function toggleLogDetails(id) {
    const el = document.getElementById(id);
    el.classList.toggle('open');
    const header = el.previousElementSibling.previousElementSibling;
    const arrow = header.querySelector('i');
    if (el.classList.contains('open')) {
        arrow.className = 'fa-solid fa-chevron-up';
    } else {
        arrow.className = 'fa-solid fa-chevron-down';
    }
}

// --------------------------------------------------------------------------
// Web Speech API: Text to Speech (TTS)
// --------------------------------------------------------------------------
function speakText(text, langName) {
    if (!('speechSynthesis' in window)) {
        console.warn("Speech Synthesis is not supported in this browser.");
        return;
    }
    
    window.speechSynthesis.cancel(); // Cancel active speech
    
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLangCode = LANG_LOCALE_MAP[langName] || 'en-US';
    utterance.lang = targetLangCode;
    utterance.rate = state.speechRate || 0.85; 
    
    utterance.onend = () => {
        const handsFree = document.getElementById('hands-free-toggle');
        if (handsFree && handsFree.checked && state.activeScreen === 'lesson-screen') {
            setTimeout(() => {
                if (!state.isRecordingChat && !state.isRecordingPractice) {
                    toggleChatVoiceInput();
                }
            }, 600);
        }
    };
    
    // Find matching speech engine native voice
    let voices = window.speechSynthesis.getVoices();
    
    const findVoice = () => {
        let bestVoice = voices.find(v => v.lang.toLowerCase() === targetLangCode.toLowerCase());
        if (!bestVoice) {
            bestVoice = voices.find(v => v.lang.toLowerCase().startsWith(targetLangCode.split('-')[0].toLowerCase()));
        }
        if (!bestVoice) {
            bestVoice = voices.find(v => v.name.toLowerCase().includes(langName.toLowerCase()));
        }
        if (bestVoice) {
            utterance.voice = bestVoice;
        }
        window.speechSynthesis.speak(utterance);
    };

    if (voices.length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
            voices = window.speechSynthesis.getVoices();
            findVoice();
        };
    } else {
        findVoice();
    }
}

// --------------------------------------------------------------------------
// Web Speech API: Speech to Text (Speech Recognition)
// --------------------------------------------------------------------------
function initSpeechRecognition() {
    window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!window.SpeechRecognition) {
        console.warn("Speech Recognition is not supported in this browser.");
        // Hide mic buttons or show warning
        const micBtns = document.querySelectorAll('.btn-mic');
        micBtns.forEach(btn => {
            btn.style.opacity = '0.5';
            btn.title = 'Speech recognition not supported in this browser (Use Chrome)';
        });
        return;
    }
    
    const recognition = new window.SpeechRecognition();
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    
    // Event Handlers
    recognition.onstart = () => {
        console.log("Speech recognition started.");
    };
    
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const confidence = event.results[0][0].confidence;
        console.log(`Speech recognized: "${transcript}" (Confidence: ${confidence})`);
        
        if (state.isRecordingCall) {
            handleCallRecognitionResult(transcript, confidence);
        } else if (state.isRecordingChat) {
            const input = document.getElementById('chat-text-input');
            input.value = transcript;
            // Stop recording class
            document.getElementById('chat-mic-btn').classList.remove('recording');
            document.getElementById('speech-wave-indicator').classList.remove('active');
            state.isRecordingChat = false;
            // Auto submit
            sendChatMessage();
        } else if (state.isRecordingPractice) {
            handlePracticeRecognitionResult(transcript, confidence);
        }
    };
    
    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        stopSpeechRecognitionUI();
    };
    
    recognition.onend = () => {
        console.log("Speech recognition stopped.");
        stopSpeechRecognitionUI();
    };
    
    state.speechRecognition = recognition;
}

function stopSpeechRecognitionUI() {
    document.getElementById('chat-mic-btn').classList.remove('recording');
    document.getElementById('speech-wave-indicator').classList.remove('active');
    
    document.getElementById('practice-mic-btn').classList.remove('recording');
    document.getElementById('practice-wave-indicator').classList.remove('active');
    
    state.isRecordingChat = false;
    state.isRecordingPractice = false;
}

function toggleChatVoiceInput() {
    if (!state.speechRecognition) {
        alert("Web Speech API is not supported in this browser. Please use Google Chrome.");
        return;
    }
    
    if (state.isRecordingChat) {
        state.speechRecognition.stop();
    } else {
        // Cancel output synthesis so mic doesn't catch tutor output
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        
        state.isRecordingChat = true;
        document.getElementById('chat-mic-btn').classList.add('recording');
        document.getElementById('speech-wave-indicator').classList.add('active');
        
        // Configure language locale
        state.speechRecognition.lang = LANG_LOCALE_MAP[state.currentLanguage] || 'en-IN';
        state.speechRecognition.start();
    }
}

function stopSpeechRecognition() {
    if (state.speechRecognition) {
        state.speechRecognition.stop();
    }
}

// --------------------------------------------------------------------------
// Pronunciation Practice Mode
// --------------------------------------------------------------------------
function openPronunciationModal(targetPhrase, translation) {
    state.practiceTarget = targetPhrase;
    state.practiceTranslation = translation || '';
    
    document.getElementById('practice-target-phrase').innerText = targetPhrase;
    document.getElementById('practice-phrase-translation').innerText = translation || 'No translation';
    
    // Reset modal UI
    document.getElementById('practice-result-box').style.display = 'none';
    document.getElementById('practice-status-text').innerText = 'Click the microphone to start speaking.';
    document.getElementById('practice-status-text').style.display = 'block';
    
    document.getElementById('pronunciation-modal').classList.add('active');
}

function togglePracticeVoiceInput() {
    if (!state.speechRecognition) {
        alert("Web Speech API is not supported in this browser. Please use Google Chrome.");
        return;
    }
    
    if (state.isRecordingPractice) {
        state.speechRecognition.stop();
    } else {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        
        state.isRecordingPractice = true;
        document.getElementById('practice-mic-btn').classList.add('recording');
        document.getElementById('practice-wave-indicator').classList.add('active');
        document.getElementById('practice-status-text').innerText = 'Listening closely... Repeat the phrase now.';
        document.getElementById('practice-result-box').style.display = 'none';
        
        // Configure language locale
        state.speechRecognition.lang = LANG_LOCALE_MAP[state.currentLanguage] || 'en-IN';
        state.speechRecognition.start();
    }
}

async function handlePracticeRecognitionResult(transcript, confidence) {
    document.getElementById('practice-status-text').innerText = 'Processing your speech...';
    
    try {
        const response = await fetch(`${API_BASE}/practice-pronunciation`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                expected: state.practiceTarget,
                actual: transcript
            })
        });
        const data = await response.json();
        
        if (data.success) {
            // Update weak spots in local state
            state.weakSpots = data.weak_spots || [];
            
            // Visualize score
            document.getElementById('result-score-value').innerText = `${data.score}%`;
            
            // Circular progress ring updates
            const ring = document.querySelector('.circular-progress');
            let color = 'var(--color-danger)';
            if (data.score >= 80) color = 'var(--color-success)';
            else if (data.score >= 50) color = 'var(--color-warning)';
            
            ring.style.background = `radial-gradient(closest-side, var(--bg-dark) 79%, transparent 80% 100%),
                                    conic-gradient(${color} ${data.score}%, rgba(255, 255, 255, 0.08) 0)`;
                                    
            // Render word highlights
            const alignmentContainer = document.getElementById('result-word-alignment');
            alignmentContainer.innerHTML = '';
            
            data.alignment.forEach(item => {
                const span = document.createElement('span');
                span.className = `aligned-word ${item.status}`;
                span.innerText = item.word;
                alignmentContainer.appendChild(span);
            });
            
            // Feedback text
            const feedbackText = document.getElementById('result-feedback-text');
            if (data.score >= 80) {
                // Reward +10 XP locally
                if (state.user) {
                    state.user.xp_score = (state.user.xp_score || 0) + 10;
                    updateProfileBadges();
                }
                feedbackText.innerText = `Fantastic pronunciation! Native levels of accuracy. (+10 XP) (Heard: "${transcript}")`;
                feedbackText.style.color = '#34d399';
            } else if (data.score >= 50) {
                feedbackText.innerText = `Good attempt, but some words were unclear. Try again. (Heard: "${transcript}")`;
                feedbackText.style.color = '#fbbf24';
            } else {
                feedbackText.innerText = `Struggling to match. Make sure you read the target script words clearly. (Heard: "${transcript}")`;
                feedbackText.style.color = '#f87171';
            }
            
            document.getElementById('practice-status-text').style.display = 'none';
            document.getElementById('practice-result-box').style.display = 'grid';
        } else {
            alert(`Practice evaluation failed: ${data.error}`);
            document.getElementById('practice-status-text').innerText = 'Evaluation failed. Click mic to retry.';
        }
    } catch (err) {
        console.error(err);
        alert("Server communication error.");
        document.getElementById('practice-status-text').innerText = 'Communication error. Click mic to retry.';
    }
}

// --------------------------------------------------------------------------
// Phrasebook & Learning Examples Reference
// --------------------------------------------------------------------------
const GUIDE_PHRASES = {
    'Bengali': [
        { target: 'কেমন আছেন?', translation: 'How are you?', tip: 'Polite greeting for general use.' },
        { target: 'আমি ভালো আছি', translation: 'I am well', tip: 'Pairs pronoun "আমি" with "আছি" (first-person singular).' },
        { target: 'ধন্যবাদ', translation: 'Thank you', tip: 'Standard expression of gratitude.' }
    ],
    'Tamil': [
        { target: 'எப்படி இருக்கீங்க?', translation: 'How are you?', tip: 'Polite greeting suffix agreement.' },
        { target: 'நான் நல்லா இருக்கேன்', translation: 'I am well', tip: 'Pairs pronoun "நான்" with "-இருக்கேன்" (first-person).' },
        { target: 'நன்றி', translation: 'Thank you', tip: 'Formal way to say thank you.' }
    ],
    'Hindi': [
        { target: 'आप कैसे हैं?', translation: 'How are you?', tip: 'Formal question to ask how someone is.' },
        { target: 'मैं ठीक हूँ', translation: 'I am fine', tip: 'Pairs pronoun "मैं" with "हूँ" (first-person singular).' },
        { target: 'धन्यवाद', translation: 'Thank you', tip: 'Formal expression of thanks.' }
    ],
    'Telugu': [
        { target: 'మీరు ఎలా ఉన్నారు?', translation: 'How are you?', tip: 'Formal Telugu greeting.' },
        { target: 'నేను క్షేమంగా ఉన్నాను', translation: 'I am well', tip: 'Pairs pronoun "నేను" with "ఉన్నాను" (first-person).' },
        { target: 'ధన్యవాదాలు', translation: 'Thank you', tip: 'Formal Telugu thank you.' }
    ],
    'Marathi': [
        { target: 'तुम्ही कसे आहात?', translation: 'How are you?', tip: 'Formal/polite Marathi greeting.' },
        { target: 'मी ठीक आहे', translation: 'I am fine', tip: 'Pairs pronoun "मी" with copula "आहे" (first-person).' },
        { target: 'धन्यवाद', translation: 'Thank you', tip: 'Standard formal thank you.' }
    ],
    'Kannada': [
        { target: 'ನೀವು ಹೇಗಿದ್ದೀರಿ?', translation: 'How are you?', tip: 'Polite Kannada question.' },
        { target: 'ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ', translation: 'I am well', tip: 'Pairs pronoun "ನಾನು" with suffix "-ಇದ್ದೇನೆ".' },
        { target: 'ಧನ್ಯವಾದಗಳು', translation: 'Thank you', tip: 'Formal expression of thanks.' }
    ],
    'Spanish': [
        { target: '¿Cómo estás?', translation: 'How are you?', tip: 'Informal greeting using "estar" (temporary state).' },
        { target: 'Yo estoy bien', translation: 'I am well', tip: 'Pairs pronoun "Yo" with conjugation "estoy".' },
        { target: 'Muchas gracias', translation: 'Thank you very much', tip: 'Standard expression of thanks.' }
    ],
    'French': [
        { target: 'Comment ça va ?', translation: 'How is it going?', tip: 'Common casual greeting.' },
        { target: 'Je suis fatigué', translation: 'I am tired', tip: 'Pairs pronoun "Je" with verb "suis" (être).' },
        { target: 'Merci beaucoup', translation: 'Thank you very much', tip: 'Standard French expression of gratitude.' }
    ],
    'German': [
        { target: 'Wie geht es dir?', translation: 'How are you?', tip: 'Informal way to ask how someone is.' },
        { target: 'Ich bin müde', translation: 'I am tired', tip: 'Pairs pronoun "Ich" with verb "bin" (sein).' },
        { target: 'Vielen Dank', translation: 'Thank you very much', tip: 'Common German thank you.' }
    ],
    'English': [
        { target: 'How are you?', translation: 'How are you?', tip: 'Standard friendly greeting.' },
        { target: 'I am doing well', translation: 'I am doing well', tip: 'Pairs pronoun "I" with "am" (first-person singular).' },
        { target: 'Thank you', translation: 'Thank you', tip: 'Standard expression of gratitude.' }
    ]
};

function renderLanguageExamples() {
    const container = document.getElementById('guide-phrases-container');
    if (!container) return;
    
    container.innerHTML = '';
    const phrases = GUIDE_PHRASES[state.currentLanguage] || [];
    
    if (phrases.length === 0) {
        container.innerHTML = `<p class="subtext">No examples available for ${state.currentLanguage}.</p>`;
        return;
    }
    
    phrases.forEach(p => {
        const row = document.createElement('div');
        row.className = 'phrase-row-card';
        row.innerHTML = `
            <div class="phrase-text-block">
                <span class="phrase-target">${p.target}</span>
                <span class="phrase-translation-text">${p.translation}</span>
                <span class="phrase-tip">💡 ${p.tip}</span>
            </div>
            <div class="phrase-actions">
                <button class="phrase-action-btn listen" title="Listen to pronunciation"><i class="fa-solid fa-volume-high"></i> Listen</button>
                <button class="phrase-action-btn practice" title="Practice speaking this phrase"><i class="fa-solid fa-microphone"></i> Practice</button>
            </div>
        `;
        
        // Add events
        row.querySelector('.listen').addEventListener('click', () => {
            speakText(p.target, state.currentLanguage);
        });
        
        row.querySelector('.practice').addEventListener('click', () => {
            openPronunciationModal(p.target, p.translation);
        });
        
        container.appendChild(row);
    });
}

// --------------------------------------------------------------------------
// Quiz Module Controller
// --------------------------------------------------------------------------
let quizState = {
    questions: [],
    currentIdx: 0,
    score: 0,
    selectedOptionIdx: null
};

async function startQuiz() {
    try {
        const response = await fetch(`${API_BASE}/quiz-questions`);
        const data = await response.json();
        
        if (data.success) {
            quizState.questions = data.questions;
            quizState.currentIdx = 0;
            quizState.score = 0;
            quizState.selectedOptionIdx = null;
            
            // Set Badges
            document.getElementById('quiz-lang-badge').innerText = data.language;
            document.getElementById('quiz-focus-badge').innerText = data.has_weak_spots ? 'Adaptive Review' : 'General Vocabulary';
            
            // Toggle screen
            switchScreen('quiz-screen');
            
            // Reset completes
            document.getElementById('quiz-active-state').style.display = 'block';
            document.getElementById('quiz-complete-state').style.display = 'none';
            
            displayQuizQuestion();
        } else {
            alert(`Failed to load quiz questions: ${data.error}`);
        }
    } catch (err) {
        console.error(err);
        alert("Server communication error while starting quiz.");
    }
}

function displayQuizQuestion() {
    const q = quizState.questions[quizState.currentIdx];
    if (!q) return;

    quizState.selectedOptionIdx = null;

    // Hide Next button, Hide Explanation
    document.getElementById('quiz-next-btn').style.display = 'none';
    document.getElementById('quiz-explanation-box').style.display = 'none';

    // Update Progress
    const total = quizState.questions.length;
    const currentNum = quizState.currentIdx + 1;
    const progressPercent = Math.round((currentNum / total) * 100);
    
    document.getElementById('quiz-current-idx').innerText = currentNum;
    document.getElementById('quiz-total-count').innerText = total;
    document.getElementById('quiz-progress-percent').innerText = `${progressPercent}%`;
    document.getElementById('quiz-progress-bar-fill').style.width = `${progressPercent}%`;

    // Render Text
    let questionTitle = q.question;
    if (q.adapted) {
        questionTitle = `<span style="background: rgba(0, 242, 254, 0.12); border: 1px solid var(--color-secondary); color: var(--color-secondary); font-size: 0.72rem; padding: 2px 6px; border-radius: 4px; font-weight: 700; margin-right: 8px; vertical-align: middle;"><i class="fa-solid fa-brain"></i> Weak Spot Review</span> ` + questionTitle;
    }
    document.getElementById('quiz-question-text').innerHTML = questionTitle;

    // Render Options
    const optionsContainer = document.getElementById('quiz-options-container');
    optionsContainer.innerHTML = '';

    const labelLetters = ['A', 'B', 'C', 'D'];

    q.options.forEach((opt, idx) => {
        const card = document.createElement('div');
        card.className = 'quiz-option-card';
        card.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px;">
                <span class="quiz-option-label">${labelLetters[idx]}</span>
                <span>${opt}</span>
            </div>
            <div class="quiz-icon-status"></div>
        `;
        
        card.addEventListener('click', () => handleQuizOptionSelect(idx));
        optionsContainer.appendChild(card);
    });
}

function handleQuizOptionSelect(idx) {
    if (quizState.selectedOptionIdx !== null) return;
    
    quizState.selectedOptionIdx = idx;
    const q = quizState.questions[quizState.currentIdx];
    const isCorrect = (idx === q.correctIndex);
    
    if (isCorrect) {
        quizState.score += 1;
    }
    
    const optionsContainer = document.getElementById('quiz-options-container');
    const cards = optionsContainer.querySelectorAll('.quiz-option-card');
    
    cards.forEach((card, cardIdx) => {
        card.classList.add('disabled');
        
        if (cardIdx === q.correctIndex) {
            card.classList.add('correct');
            card.querySelector('.quiz-icon-status').innerHTML = `<i class="fa-solid fa-circle-check"></i>`;
        } else if (cardIdx === idx) {
            card.classList.add('incorrect');
            card.querySelector('.quiz-icon-status').innerHTML = `<i class="fa-solid fa-circle-xmark"></i>`;
        }
    });

    // Show Explanation
    const expBox = document.getElementById('quiz-explanation-box');
    const expText = document.getElementById('quiz-explanation-text');
    expText.innerText = q.explanation;
    expBox.style.display = 'block';

    // Show Next Button
    document.getElementById('quiz-next-btn').style.display = 'block';
}

function nextQuizQuestion() {
    quizState.currentIdx += 1;
    if (quizState.currentIdx < quizState.questions.length) {
        displayQuizQuestion();
    } else {
        showQuizResults();
    }
}

function showQuizResults() {
    document.getElementById('quiz-active-state').style.display = 'none';
    document.getElementById('quiz-complete-state').style.display = 'block';

    const total = quizState.questions.length;
    const percent = Math.round((quizState.score / total) * 100);

    document.getElementById('quiz-score-percent').innerText = `${percent}%`;

    const ring = document.getElementById('quiz-score-circle-element');
    let color = 'var(--color-danger)';
    if (percent >= 80) color = 'var(--color-success)';
    else if (percent >= 50) color = 'var(--color-warning)';
    
    ring.style.background = `radial-gradient(closest-side, var(--bg-dark) 79%, transparent 80% 100%),
                            conic-gradient(${color} ${percent}%, rgba(255, 255, 255, 0.08) 0)`;

    document.getElementById('quiz-score-summary').innerText = `You got ${quizState.score} out of ${total} questions correct.`;

    const recText = document.getElementById('quiz-recommendations-text');
    if (percent === 100) {
        recText.innerText = "Exceptional performance! You have mastered your conjugations and vocabulary. Keep holding conversation lessons to practice fluency.";
    } else if (percent >= 80) {
        recText.innerText = "Excellent job! You have a solid grasp of this language. Pay close attention to any highlighted tutor corrections to reach 100%.";
    } else if (percent >= 50) {
        recText.innerText = "Good try, but there is room for improvement. Spend more time looking at the 'Language Guide & Examples' references on your dashboard and practice speaking.";
    } else {
        recText.innerText = "Struggling with conjugations or basic vocabulary. Start casual conversations in the Lesson Space. The Tutor will adapt to help you build up from here.";
    }
}

// --------------------------------------------------------------------------
// Grammar Library & Video Vocabulary Hub Dictionaries
// --------------------------------------------------------------------------
const VOCAB_VIDEOS = {
    'Bengali': 'assets/bengali_demo.webp',
    'Tamil': 'assets/tamil_demo.webp',
    'Hindi': 'assets/hindi_demo.webp',
    'Telugu': 'assets/telugu_demo.webp',
    'Marathi': 'assets/marathi_demo.webp',
    'Kannada': 'assets/kannada_demo.webp',
    'Spanish': 'assets/telugu_demo.webp',
    'French': 'assets/marathi_demo.webp',
    'German': 'assets/kannada_demo.webp',
    'English': 'assets/hindi_demo.webp'
};

const GRAMMAR_LIBRARY_DATA = {
    'Bengali': {
        conjugation: {
            title: 'Present Copula Conjugation (Verb "To Be")',
            desc: 'Bengali present tense conjugations of verb "আছি" (achi) showing pronoun-verb agreement.',
            table: [
                { pronoun: 'আমি (I)', verb: 'আছি (achi)', translation: 'I am' },
                { pronoun: 'তুমি (You - informal)', verb: 'আছো (acho)', translation: 'You are' },
                { pronoun: 'আপনি (You - formal)', verb: 'আছেন (achen)', translation: 'You are' },
                { pronoun: 'সে (He/She - informal)', verb: 'আছে (ache)', translation: 'He/She is' },
                { pronoun: 'তিনি (He/She - formal)', verb: 'আছেন (achen)', translation: 'He/She is' }
            ]
        },
        syntax: {
            title: 'Subject-Object-Verb (SOV) Word Order',
            pattern: 'S + O + V',
            desc: 'Unlike English (SVO), Bengali sentences place the Verb at the very end.',
            examples: [
                { target: 'আমি বই পড়ি।', translation: 'I read a book. (Literally: I book read.)', translit: 'Ami boi pori.' },
                { target: 'সে ভাত খায়।', translation: 'He eats rice. (Literally: He rice eats.)', translit: 'Se bhat khay.' }
            ]
        },
        rules: {
            title: 'Honorific Pronouns & Plurals',
            desc: 'Bengali distinguishes levels of formality for second and third person pronouns.',
            explanations: [
                { rule: 'Informal Second-Person', example: 'তুমি কেমন আছো? (Tumi kemon acho?) - How are you?' },
                { rule: 'Formal Second-Person', example: 'আপনি কেমন আছেন? (Apni kemon achen?) - How are you?' },
                { rule: 'Plural suffix -রা / -গুলো', example: 'ছেলেরা খেলছে (Chelerā khelche) - The boys are playing.' }
            ]
        }
    },
    'Tamil': {
        conjugation: {
            title: 'Present Tense Auxiliaries (Verb "To Be")',
            desc: 'Tamil present tense conjugations showing subject agreement markers.',
            table: [
                { pronoun: 'நான் (I)', verb: 'இருக்கேன் (irukken)', translation: 'I am' },
                { pronoun: 'நீ (You - informal)', verb: 'இருக்கே (irukke)', translation: 'You are' },
                { pronoun: 'நீங்கள் (You - formal/plural)', verb: 'இருக்கೀங்க (irukkinga)', translation: 'You are' },
                { pronoun: 'அவன் (He - informal)', verb: 'இருக்கான் (irukkan)', translation: 'He is' },
                { pronoun: 'அவள் (She - informal)', verb: 'இருக்கா (irukka)', translation: 'She is' }
            ]
        },
        syntax: {
            title: 'Subject-Object-Verb (SOV) Word Order',
            pattern: 'S + O + V',
            desc: 'Tamil employs a Subject-Object-Verb syntax with flexible word order due to strong case endings.',
            examples: [
                { target: 'நான் பழம் சாப்பிடுகிறேன்.', translation: 'I eat fruit. (Literally: I fruit eat.)', translit: 'Nan pazham sappidugiren.' },
                { target: 'அவன் புத்தகம் படிக்கிறான்.', translation: 'He reads a book. (Literally: He book reads.)', translit: 'Avan puthagam padikkiran.' }
            ]
        },
        rules: {
            title: 'Pronoun Formality levels',
            desc: 'Formal pronouns are used to show respect to elders or strangers.',
            explanations: [
                { rule: 'Informal "You"', example: 'நீ எப்படி இருக்கே? (Ni eppadi irukke?) - How are you?' },
                { rule: 'Polite "You"', example: 'நீங்கள் எப்படி இருக்கீங்க? (Ningal eppadi irukkinga?) - How are you?' }
            ]
        }
    },
    'Hindi': {
        conjugation: {
            title: 'Present Auxiliary Verb "होना" (To Be)',
            desc: 'Hindi copula verbs corresponding to subject pronouns in the present tense.',
            table: [
                { pronoun: 'मैं (I)', verb: 'हूँ (hoon)', translation: 'I am' },
                { pronoun: 'तुम (You - informal)', verb: 'हो (ho)', translation: 'You are' },
                { pronoun: 'आप (You - formal)', verb: 'हैं (hain)', translation: 'You are' },
                { pronoun: 'यह/वह (He/She/It)', verb: 'है (hai)', translation: 'He/She/It is' },
                { pronoun: 'हम (We)', verb: 'हैं (hain)', translation: 'We are' }
            ]
        },
        syntax: {
            title: 'Subject-Object-Verb (SOV) Word Order',
            pattern: 'S + O + V',
            desc: 'Standard sentences in Hindi end with the verb, preceded by the object.',
            examples: [
                { target: 'मैं हिंदी सीखता हूँ।', translation: 'I learn Hindi. (Literally: I Hindi learning am.)', translit: 'Main Hindi seekhta hoon.' },
                { target: 'वह सेब खाता है।', translation: 'He eats an apple. (Literally: He apple eating is.)', translit: 'Wah seb khata hai.' }
            ]
        },
        rules: {
            title: 'Noun Gender & Verb Agreement',
            desc: 'Hindi verbs conjugate differently depending on whether the subject is masculine or feminine.',
            explanations: [
                { rule: 'Masculine Singular (-ता)', example: 'मैं बोलता हूँ (Main bolta hoon) - I speak (masc).' },
                { rule: 'Feminine Singular (-ती)', example: 'मैं बोलती हूँ (Main bolti hoon) - I speak (fem).' }
            ]
        }
    },
    'Telugu': {
        conjugation: {
            title: 'Present Copula Verb "ఉండు" (To Be)',
            desc: 'Telugu present tense endings matching personal subject pronouns.',
            table: [
                { pronoun: 'నేను (I)', verb: 'ఉన్నాను (unnanu)', translation: 'I am' },
                { pronoun: 'నువ్వు (You - informal)', verb: 'ఉన్నావు (unnavu)', translation: 'You are' },
                { pronoun: 'మీరు (You - formal)', verb: 'ఉన్నారు (unnaru)', translation: 'You are' },
                { pronoun: 'అతడు (He - informal)', verb: 'ఉన్నాడు (unnadu)', translation: 'He is' },
                { pronoun: 'ఆమె (She - informal)', verb: 'ఉంది (undi)', translation: 'She is' }
            ]
        },
        syntax: {
            title: 'Subject-Object-Verb (SOV) Word Order',
            pattern: 'S + O + V',
            desc: 'Telugu uses an SOV structure, with suffixes attached to nouns indicating roles.',
            examples: [
                { target: 'నేను పాలు తాగుతున్నాను.', translation: 'I am drinking milk. (Literally: I milk drinking am.)', translit: 'Nenu paalu thaguthunnanu.' },
                { target: 'అతడు పుస్తకం చదువుతున్నాడు.', translation: 'He is reading a book. (Literally: He book reading is.)', translit: 'Athadu pusthakam chadhuvuthunnadu.' }
            ]
        },
        rules: {
            title: 'Formality Pronoun Shift',
            desc: 'Switching pronouns shows politeness and changes verb suffixes.',
            explanations: [
                { rule: 'Informal Pronoun', example: 'నువ్వు ఎలా ఉన్నావు? (Nuvvu ela unnavu?) - How are you?' },
                { rule: 'Formal Pronoun', example: 'మీరు ఎలా ఉన్నారు? (Meeru ela unnaru?) - How are you?' }
            ]
        }
    },
    'Marathi': {
        conjugation: {
            title: 'Present Copula Agreement (Verb "असणे")',
            desc: 'Marathi present tense verb inflections corresponding to pronouns.',
            table: [
                { pronoun: 'मी (I)', verb: 'आहे (ahe)', translation: 'I am' },
                { pronoun: 'तू (You - informal)', verb: 'आहेस (ahes)', translation: 'You are' },
                { pronoun: 'तुम्ही (You - formal)', verb: 'आहात (ahat)', translation: 'You are' },
                { pronoun: 'तो (He - informal)', verb: 'आहे (ahe)', translation: 'He is' },
                { pronoun: 'ती (She - informal)', verb: 'आहे (ahe)', translation: 'She is' }
            ]
        },
        syntax: {
            title: 'Subject-Object-Verb (SOV) Word Order',
            pattern: 'S + O + V',
            desc: 'Marathi maintains SOV word order. Adjectives come before nouns they describe.',
            examples: [
                { target: 'मी मराठी शिकतो.', translation: 'I learn Marathi (masc). (Literally: I Marathi learn.)', translit: 'Mi Marathi shikto.' },
                { target: 'ती सफरचंद खाते.', translation: 'She eats an apple. (Literally: She apple eats.)', translit: 'Ti safarchand khate.' }
            ]
        },
        rules: {
            title: 'Verb Endings & Gender',
            desc: 'Marathi verb endings in first person change based on the speaker\'s gender.',
            explanations: [
                { rule: 'Speaker is Male', example: 'मी जेवलो (Mi jevalo) - I ate.' },
                { rule: 'Speaker is Female', example: 'मी जेवले (Mi jevale) - I ate.' }
            ]
        }
    },
    'Kannada': {
        conjugation: {
            title: 'Present Tense Copula Verb (Verb "ಇರು")',
            desc: 'Kannada present tense copula conjugation and suffix endings.',
            table: [
                { pronoun: 'ನಾನು (I)', verb: 'ಇದ್ದೇನೆ (iddene)', translation: 'I am' },
                { pronoun: 'ನೀನು (You - informal)', verb: 'ಇದ್ದೀಯ (iddiya)', translation: 'You are' },
                { pronoun: 'ನೀವು (You - formal)', verb: 'ಇದ್ದೀರಿ (iddiri)', translation: 'You are' },
                { pronoun: 'ಅವನು (He - informal)', verb: 'ಇದ್ದಾನೆ (iddane)', translation: 'He is' },
                { pronoun: 'ಅವಳು (She - informal)', verb: 'ಇದ್ದಾಳೆ (iddale)', translation: 'She is' }
            ]
        },
        syntax: {
            title: 'Subject-Object-Verb (SOV) Word Order',
            pattern: 'S + O + V',
            desc: 'Kannada syntax puts the verb last. Relative clauses precede main nouns.',
            examples: [
                { target: 'ನಾನು ನೀರು ಕುಡಿಯುತ್ತೇನೆ.', translation: 'I drink water. (Literally: I water drink.)', translit: 'Nanu neeru kudiyuttene.' },
                { target: 'ಅವನು ಹಣ್ಣು ತಿನ್ನುತ್ತಾನೆ.', translation: 'He eats fruit. (Literally: He fruit eats.)', translit: 'Avanu hannu thinnuttane.' }
            ]
        },
        rules: {
            title: 'Pronominal Suffixes',
            desc: 'Verb endings in Kannada automatically encode pronoun gender and respect.',
            explanations: [
                { rule: 'Masculine Ending (-ಆನೆ)', example: 'ಅವನು ಹೋಗುತ್ತाने (Avanu hoguttane) - He goes.' },
                { rule: 'Feminine Ending (-ಆಳೆ)', example: 'ಅವಳು ಹೋಗುತ್ತಾಳೆ (Avalu hoguttale) - She goes.' }
            ]
        }
    },
    'Spanish': {
        conjugation: {
            title: 'Present Tense of "Estar" (To Be - Temporary)',
            desc: 'Spanish present tense conjugation of "estar" used for states, locations, and feelings.',
            table: [
                { pronoun: 'Yo (I)', verb: 'estoy', translation: 'I am' },
                { pronoun: 'Tú (You - informal)', verb: 'estás', translation: 'You are' },
                { pronoun: 'Él/Ella (He/She)', verb: 'está', translation: 'He/She is' },
                { pronoun: 'Usted (You - formal)', verb: 'está', translation: 'You are' },
                { pronoun: 'Nosotros (We)', verb: 'estamos', translation: 'We are' }
            ]
        },
        syntax: {
            title: 'Subject-Verb-Object (SVO) Word Order',
            pattern: 'S + V + O',
            desc: 'Spanish generally follows SVO order, though subject pronouns are often omitted.',
            examples: [
                { target: 'Yo como una manzana.', translation: 'I eat an apple.', translit: 'Yo como una manzana.' },
                { target: 'Nosotros aprendemos español.', translation: 'We learn Spanish.', translit: 'Nosotros aprendemos espanol.' }
            ]
        },
        rules: {
            title: 'Ser vs. Estar',
            desc: 'Spanish has two verbs for "to be". "Ser" is for permanent traits; "Estar" is for temporary conditions.',
            explanations: [
                { rule: 'Ser (Permanent Identity)', example: 'Yo soy de España. - I am from Spain.' },
                { rule: 'Estar (Temporary Condition)', example: 'Yo estoy cansado. - I am tired.' }
            ]
        }
    },
    'French': {
        conjugation: {
            title: 'Present Tense of "Être" (To Be)',
            desc: 'French present tense conjugation of the core auxiliary verb "être".',
            table: [
                { pronoun: 'Je (I)', verb: 'suis', translation: 'I am' },
                { pronoun: 'Tu (You - informal)', verb: 'es', translation: 'You are' },
                { pronoun: 'Il/Elle (He/She)', verb: 'est', translation: 'He/She is' },
                { pronoun: 'Nous (We)', verb: 'sommes', translation: 'We are' },
                { pronoun: 'Vous (You - formal/plural)', verb: 'êtes', translation: 'You are' }
            ]
        },
        syntax: {
            title: 'Subject-Verb-Object (SVO) Word Order',
            pattern: 'S + V + O',
            desc: 'French follows SVO ordering. Negative sentences use the double-particle "ne... pas".',
            examples: [
                { target: 'Je lis un livre.', translation: 'I read a book.', translit: 'Je lis un livre.' },
                { target: 'Elle mange du pain.', translation: 'She eats bread.', translit: 'Elle mange du pain.' }
            ]
        },
        rules: {
            title: 'Adjective Gender Agreement',
            desc: 'In French, adjectives must agree in gender (masculine/feminine) and number (plural) with nouns.',
            explanations: [
                { rule: 'Masculine Singular', example: 'Il est fatigué. - He is tired.' },
                { rule: 'Feminine Singular', example: 'Elle est fatiguée. - She is tired.' }
            ]
        }
    },
    'German': {
        conjugation: {
            title: 'Present Tense of "Sein" (To Be)',
            desc: 'German present tense conjugation of the auxiliary verb "sein".',
            table: [
                { pronoun: 'Ich (I)', verb: 'bin', translation: 'I am' },
                { pronoun: 'Du (You - informal)', verb: 'bist', translation: 'You are' },
                { pronoun: 'Er/Sie/Es (He/She/It)', verb: 'ist', translation: 'He/She/It is' },
                { pronoun: 'Wir (We)', verb: 'sind', translation: 'We are' },
                { pronoun: 'Ihr (You plural - informal)', verb: 'seid', translation: 'You are' }
            ]
        },
        syntax: {
            title: 'SVO and Verb-Second (V2) Rule',
            pattern: 'S + V + O (Main Clauses)',
            desc: 'German has highly structured word order. The conjugated verb must always be the second element.',
            examples: [
                { target: 'Ich lerne Deutsch.', translation: 'I learn German.', translit: 'Ich lerne Deutsch.' },
                { target: 'Heute lerne ich Deutsch.', translation: 'Today I learn German. (Verb "lerne" stays second.)', translit: 'Heute lerne ich Deutsch.' }
            ]
        },
        rules: {
            title: 'Noun Capitalization & Genders',
            desc: 'In German, ALL nouns are capitalized. German features three genders (masculine, feminine, neuter).',
            explanations: [
                { rule: 'Masculine (der)', example: 'der Apfel (the apple)' },
                { rule: 'Feminine (die)', example: 'die Sprache (the language)' },
                { rule: 'Neuter (das)', example: 'das Buch (the book)' }
            ]
        }
    },
    'English': {
        conjugation: {
            title: 'Present Tense of "To Be"',
            desc: 'English present tense conjugation of the verb "to be".',
            table: [
                { pronoun: 'I', verb: 'am', translation: 'I am' },
                { pronoun: 'You', verb: 'are', translation: 'You are' },
                { pronoun: 'He/She/It', verb: 'is', translation: 'He/She/It is' },
                { pronoun: 'We', verb: 'are', translation: 'We are' },
                { pronoun: 'They', verb: 'are', translation: 'They are' }
            ]
        },
        syntax: {
            title: 'Subject-Verb-Object (SVO) Word Order',
            pattern: 'S + V + O',
            desc: 'English sentences generally follow the Subject-Verb-Object word order.',
            examples: [
                { target: 'I eat an apple.', translation: 'I eat an apple.', translit: 'I eat an apple.' },
                { target: 'We learn English.', translation: 'We learn English.', translit: 'We learn English.' }
            ]
        },
        rules: {
            title: 'Articles: A, An, The',
            desc: 'English uses "a" or "an" for indefinite nouns, and "the" for definite nouns.',
            explanations: [
                { rule: 'Indefinite (A/An)', example: 'I want a book / I eat an orange.' },
                { rule: 'Definite (The)', example: 'Give me the book on the table.' }
            ]
        }
    }
};

const VOCABULARY_DATA = {
    'Bengali': {
        greetings: [
            { target: 'নমস্কার', translation: 'Hello / Greetings', translit: 'Nomoskar' },
            { target: 'शुभ সকাল', translation: 'Good morning', translit: 'Shubho shokal' },
            { target: 'शुभ रात्री', translation: 'Good night', translit: 'Shubho ratri' },
            { target: 'বিদায়', translation: 'Goodbye', translit: 'Biday' }
        ],
        numbers: [
            { target: 'এক', translation: 'One (1)', translit: 'Ek' },
            { target: 'দুই', translation: 'Two (2)', translit: 'Dui' },
            { target: 'তিন', translation: 'Three (3)', translit: 'Tin' },
            { target: 'চার', translation: 'Four (4)', translit: 'Char' }
        ],
        food: [
            { target: 'ভাত', translation: 'Rice', translit: 'Bhat' },
            { target: 'জল', translation: 'Water', translit: 'Jol' },
            { target: 'মাছ', translation: 'Fish', translit: 'Mach' },
            { target: 'ফল', translation: 'Fruit', translit: 'Fol' }
        ],
        travel: [
            { target: 'ঘর', translation: 'House / Room', translit: 'Ghor' },
            { target: 'রাস্তা', translation: 'Road / Street', translit: 'Rasta' },
            { target: 'গাড়ি', translation: 'Car', translit: 'Gari' },
            { target: 'স্টেশন', translation: 'Station', translit: 'Station' }
        ]
    },
    'Tamil': {
        greetings: [
            { target: 'வணக்கம்', translation: 'Hello / Welcome', translit: 'Vanakkam' },
            { target: 'காலை வணக்கம்', translation: 'Good morning', translit: 'Kaalai Vanakkam' },
            { target: 'நல்வரவு', translation: 'Welcome', translit: 'Nalvaravu' },
            { target: 'போய் வருகிறேன்', translation: 'Goodbye', translit: 'Poi varugiren' }
        ],
        numbers: [
            { target: 'ஒன்று', translation: 'One (1)', translit: 'Ondru' },
            { target: 'இரண்டு', translation: 'Two (2)', translit: 'Irandu' },
            { target: 'மூன்று', translation: 'Three (3)', translit: 'Moondru' },
            { target: 'நான்கு', translation: 'Four (4)', translit: 'Naangu' }
        ],
        food: [
            { target: 'உணవు', translation: 'Food', translit: 'Unavu' },
            { target: 'நீர்', translation: 'Water', translit: 'Neer' },
            { target: 'பழம்', translation: 'Fruit', translit: 'Pazham' },
            { target: 'சாதம்', translation: 'Cooked rice', translit: 'Saatham' }
        ],
        travel: [
            { target: 'வீடு', translation: 'House / Home', translit: 'Veedu' },
            { target: 'பயணம்', translation: 'Travel / Journey', translit: 'Payanam' },
            { target: 'வண்டி', translation: 'Vehicle / Car', translit: 'Vandi' },
            { target: 'ஊர்', translation: 'Town / Native place', translit: 'Oor' }
        ]
    },
    'Hindi': {
        greetings: [
            { target: 'नमस्ते', translation: 'Hello / Greetings', translit: 'Namaste' },
            { target: 'सुप्रभात', translation: 'Good morning', translit: 'Suprabhaat' },
            { target: 'शुभ रात्रि', translation: 'Good night', translit: 'Shubh raatri' },
            { target: 'अलविदा', translation: 'Goodbye', translit: 'Alvida' }
        ],
        numbers: [
            { target: 'एक', translation: 'One (1)', translit: 'Ek' },
            { target: 'दो', translation: 'Two (2)', translit: 'Do' },
            { target: 'तीन', translation: 'Three (3)', translit: 'Teen' },
            { target: 'चार', translation: 'Four (4)', translit: 'Chaar' }
        ],
        food: [
            { target: 'खाना', translation: 'Food / To eat', translit: 'Khana' },
            { target: 'पानी', translation: 'Water', translit: 'Paani' },
            { target: 'फल', translation: 'Fruit', translit: 'Fal' },
            { target: 'सब्ज़ी', translation: 'Vegetable', translit: 'Sabzi' }
        ],
        travel: [
            { target: 'घर', translation: 'House / Home', translit: 'Ghar' },
            { target: 'यात्रा', translation: 'Travel / Journey', translit: 'Yaatra' },
            { target: 'गाड़ी', translation: 'Car / Train', translit: 'Gaadi' },
            { target: 'शहर', translation: 'City', translit: 'Shahar' }
        ]
    },
    'Telugu': {
        greetings: [
            { target: 'నమస్కారం', translation: 'Hello / Greetings', translit: 'Namaskaram' },
            { target: 'శుభోదయం', translation: 'Good morning', translit: 'Shubhodayam' },
            { target: 'శుభ రాత్రి', translation: 'Good night', translit: 'Shubha raatri' },
            { target: 'వెళ్ళివస్తాను', translation: 'Goodbye', translit: 'Velli vasthanu' }
        ],
        numbers: [
            { target: 'ఒకటి', translation: 'One (1)', translit: 'Okati' },
            { target: 'రెండు', translation: 'Two (2)', translit: 'Rendu' },
            { target: 'మూడు', translation: 'Three (3)', translit: 'Moodu' },
            { target: 'నాలుగు', translation: 'Four (4)', translit: 'Naalugu' }
        ],
        food: [
            { target: 'అన్నం', translation: 'Cooked rice / Food', translit: 'Annam' },
            { target: 'నీళ్ళు', translation: 'Water', translit: 'Neellu' },
            { target: 'పండు', translation: 'Fruit', translit: 'Pandu' },
            { target: 'పాలు', translation: 'Milk', translit: 'Paalu' }
        ],
        travel: [
            { target: 'ఇల్లు', translation: 'House / Home', translit: 'Illu' },
            { target: 'ప్రయాణం', translation: 'Travel / Journey', translit: 'Prayanam' },
            { target: 'బండి', translation: 'Car / Bike', translit: 'Bandi' },
            { target: 'ఊరు', translation: 'Village / Town', translit: 'Ooru' }
        ]
    },
    'Marathi': {
        greetings: [
            { target: 'नमस्कार', translation: 'Hello / Greetings', translit: 'Namaskar' },
            { target: 'शुभ सकाळ', translation: 'Good morning', translit: 'Shubh sakaal' },
            { target: 'शुभ रात्री', translation: 'Good night', translit: 'Shubh raatri' },
            { target: 'मी येतो', translation: 'Goodbye', translit: 'Mi yeto' }
        ],
        numbers: [
            { target: 'एक', translation: 'One (1)', translit: 'Ek' },
            { target: 'दोन', translation: 'Two (2)', translit: 'Don' },
            { target: 'तीन', translation: 'Three (3)', translit: 'Teen' },
            { target: 'चार', translation: 'Four (4)', translit: 'Chaar' }
        ],
        food: [
            { target: 'जेवण', translation: 'Food / Meal', translit: 'Jevan' },
            { target: 'पाणी', translation: 'Water', translit: 'Paani' },
            { target: 'फळ', translation: 'Fruit', translit: 'Fal' },
            { target: 'दूध', translation: 'Milk', translit: 'Dudh' }
        ],
        travel: [
            { target: 'घर', translation: 'House / Home', translit: 'Ghar' },
            { target: 'प्रवास', translation: 'Travel / Journey', translit: 'Pravas' },
            { target: 'गाडी', translation: 'Car / Vehicle', translit: 'Gadi' },
            { target: 'गाव', translation: 'Village / Town', translit: 'Gaav' }
        ]
    },
    'Kannada': {
        greetings: [
            { target: 'ನಮಸ್ಕಾರ', translation: 'Hello / Greetings', translit: 'Namaskara' },
            { target: 'ಶುಭೋದಯ', translation: 'Good morning', translit: 'Shubhodaya' },
            { target: 'ಶುಭ ರಾತ್ರಿ', translation: 'Good night', translit: 'Shubha raatri' },
            { target: 'ಹೋಗಿ ಬರುತ್ತೇನೆ', translation: 'Goodbye', translit: 'Hogi baruttene' }
        ],
        numbers: [
            { target: 'ಒಂದು', translation: 'One (1)', translit: 'Ondu' },
            { target: 'ಎರಡು', translation: 'Two (2)', translit: 'Eradu' },
            { target: 'ಮೂರು', translation: 'Three (3)', translit: 'Mooru' },
            { target: 'ನಾಲ್ಕು', translation: 'Four (4)', translit: 'Naalku' }
        ],
        food: [
            { target: 'ಊಟ', translation: 'Food / Meal', translit: 'Oota' },
            { target: 'ನೀರು', translation: 'Water', translit: 'Neeru' },
            { target: 'ಹಣ್ಣು', translation: 'Fruit', translit: 'Hannu' },
            { target: 'ಹಾಲು', translation: 'Milk', translit: 'Haalu' }
        ],
        travel: [
            { target: 'ಮನೆ', translation: 'House / Home', translit: 'Mane' },
            { target: 'ಪ್ರಯಾಣ', translation: 'Travel / Journey', translit: 'Prayana' },
            { target: 'ಗಾಡಿ', translation: 'Vehicle / Car', translit: 'Gaadi' },
            { target: 'ಊರು', translation: 'Village / Town', translit: 'Ooru' }
        ]
    },
    'Spanish': {
        greetings: [
            { target: 'Hola', translation: 'Hello', translit: 'Hola' },
            { target: 'Buenos días', translation: 'Good morning', translit: 'Buenos dias' },
            { target: 'Buenas noches', translation: 'Good night', translit: 'Buenas noches' },
            { target: 'Adiós', translation: 'Goodbye', translit: 'Adios' }
        ],
        numbers: [
            { target: 'Uno', translation: 'One (1)', translit: 'Uno' },
            { target: 'Dos', translation: 'Two (2)', translit: 'Dos' },
            { target: 'Tres', translation: 'Three (3)', translit: 'Tres' },
            { target: 'Cuatro', translation: 'Four (4)', translit: 'Cuatro' }
        ],
        food: [
            { target: 'Comida', translation: 'Food / Meal', translit: 'Comida' },
            { target: 'Agua', translation: 'Water', translit: 'Agua' },
            { target: 'Fruta', translation: 'Fruit', translit: 'Fruta' },
            { target: 'Leche', translation: 'Milk', translit: 'Leche' }
        ],
        travel: [
            { target: 'Casa', translation: 'House / Home', translit: 'Casa' },
            { target: 'Viaje', translation: 'Travel / Journey', translit: 'Viaje' },
            { target: 'Coche', translation: 'Car', translit: 'Coche' },
            { target: 'Ciudad', translation: 'City', translit: 'Ciudad' }
        ]
    },
    'French': {
        greetings: [
            { target: 'Bonjour', translation: 'Hello / Good morning', translit: 'Bonjour' },
            { target: 'Bonsoir', translation: 'Good evening', translit: 'Bonsoir' },
            { target: 'Bonne nuit', translation: 'Good night', translit: 'Bonne nuit' },
            { target: 'Au revoir', translation: 'Goodbye', translit: 'Au revoir' }
        ],
        numbers: [
            { target: 'Un', translation: 'One (1)', translit: 'Un' },
            { target: 'Deux', translation: 'Two (2)', translit: 'Deux' },
            { target: 'Trois', translation: 'Three (3)', translit: 'Trois' },
            { target: 'Quatre', translation: 'Four (4)', translit: 'Quatre' }
        ],
        food: [
            { target: 'Nourriture', translation: 'Food', translit: 'Nourriture' },
            { target: 'Eau', translation: 'Water', translit: 'Eau' },
            { target: 'Fruit', translation: 'Fruit', translit: 'Fruit' },
            { target: 'Pain', translation: 'Bread', translit: 'Pain' }
        ],
        travel: [
            { target: 'Maison', translation: 'House / Home', translit: 'Maison' },
            { target: 'Voyage', translation: 'Travel / Journey', translit: 'Voyage' },
            { target: 'Voiture', translation: 'Car', translit: 'Voiture' },
            { target: 'Ville', translation: 'City', translit: 'Ville' }
        ]
    },
    'German': {
        greetings: [
            { target: 'Hallo', translation: 'Hello', translit: 'Hallo' },
            { target: 'Guten Morgen', translation: 'Good morning', translit: 'Guten Morgen' },
            { target: 'Gute Nacht', translation: 'Good night', translit: 'Gute Nacht' },
            { target: 'Auf Wiedersehen', translation: 'Goodbye', translit: 'Auf Wiedersehen' }
        ],
        numbers: [
            { target: 'Eins', translation: 'One (1)', translit: 'Eins' },
            { target: 'Zwei', translation: 'Two (2)', translit: 'Zwei' },
            { target: 'Drei', translation: 'Three (3)', translit: 'Drei' },
            { target: 'Vier', translation: 'Four (4)', translit: 'Vier' }
        ],
        food: [
            { target: 'Essen', translation: 'Food / Meal', translit: 'Essen' },
            { target: 'Wasser', translation: 'Water', translit: 'Wasser' },
            { target: 'Obst', translation: 'Fruit', translit: 'Obst' },
            { target: 'Brot', translation: 'Bread', translit: 'Brot' }
        ],
        travel: [
            { target: 'Haus', translation: 'House / Home', translit: 'Haus' },
            { target: 'Reise', translation: 'Travel / Journey', translit: 'Reise' },
            { target: 'Auto', translation: 'Car', translit: 'Auto' },
            { target: 'Stadt', translation: 'City', translit: 'Stadt' }
        ]
    },
    'English': {
        greetings: [
            { target: 'Hello', translation: 'Hello', translit: 'Hello' },
            { target: 'Good morning', translation: 'Good morning', translit: 'Good morning' },
            { target: 'Good night', translation: 'Good night', translit: 'Good night' },
            { target: 'Goodbye', translation: 'Goodbye', translit: 'Goodbye' }
        ],
        numbers: [
            { target: 'One', translation: 'One (1)', translit: 'One' },
            { target: 'Two', translation: 'Two (2)', translit: 'Two' },
            { target: 'Three', translation: 'Three (3)', translit: 'Three' },
            { target: 'Four', translation: 'Four (4)', translit: 'Four' }
        ],
        food: [
            { target: 'Food', translation: 'Food / Meal', translit: 'Food' },
            { target: 'Water', translation: 'Water', translit: 'Water' },
            { target: 'Fruit', translation: 'Fruit', translit: 'Fruit' },
            { target: 'Milk', translation: 'Milk', translit: 'Milk' }
        ],
        travel: [
            { target: 'House', translation: 'House / Home', translit: 'House' },
            { target: 'Travel', translation: 'Travel / Journey', translit: 'Travel' },
            { target: 'Car', translation: 'Car', translit: 'Car' },
            { target: 'City', translation: 'City', translit: 'City' }
        ]
    }
};

function renderGrammarLibrary() {
    const displayPanel = document.getElementById('grammar-rules-display');
    if (!displayPanel) return;

    displayPanel.innerHTML = '';
    let langData = GRAMMAR_LIBRARY_DATA[state.currentLanguage];
    if (!langData) {
        GRAMMAR_LIBRARY_DATA[state.currentLanguage] = {
            conjugation: {
                title: `Copula Agreement in ${state.currentLanguage}`,
                desc: 'Present tense copula conjugations matching subject pronouns.',
                table: [
                    { pronoun: 'I', verb: `Am (${state.currentLanguage})`, translation: 'I am' },
                    { pronoun: 'You (informal)', verb: `Are (${state.currentLanguage})`, translation: 'You are' },
                    { pronoun: 'He/She', verb: `Is (${state.currentLanguage})`, translation: 'He/She is' }
                ]
            },
            syntax: {
                title: 'Subject-Verb-Object (SVO) Word Order',
                pattern: 'S + V + O',
                desc: `Word order structure for basic statements in ${state.currentLanguage}.`,
                examples: [
                    { target: `I learn ${state.currentLanguage}.`, translation: `I learn ${state.currentLanguage}.`, translit: 'Example' }
                ]
            },
            rules: {
                title: 'Pronoun Politeness Shift',
                desc: 'Politeness categories in pronoun usage.',
                explanations: [
                    { rule: 'Informal Pronoun', example: 'Standard informal form' },
                    { rule: 'Formal Pronoun', example: 'Polite respectful form' }
                ]
            }
        };
        langData = GRAMMAR_LIBRARY_DATA[state.currentLanguage];
    }

    const activeSubtab = state.activeGrammarSubtab || 'conjugation';

    if (activeSubtab === 'conjugation') {
        const conj = langData.conjugation;
        let tableRowsHtml = conj.table.map(row => `
            <div class="phrase-row-card" style="padding: 10px 14px; margin-bottom: 8px;">
                <div style="display: flex; flex-direction: column;">
                    <span style="font-size: 0.78rem; text-transform: uppercase; color: var(--color-secondary); font-weight: 700;">${row.pronoun}</span>
                    <span style="font-family: 'Space Grotesk', sans-serif; font-size: 1.1rem; font-weight: 800; color: white;">${row.verb}</span>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <span style="font-size: 0.88rem; color: var(--text-muted);">${row.translation}</span>
                    <button class="phrase-action-btn listen" data-target="${row.verb}" style="padding: 4px 10px;" title="Listen"><i class="fa-solid fa-volume-high"></i></button>
                    <button class="phrase-action-btn practice" data-target="${row.verb}" data-trans="${row.translation}" style="padding: 4px 10px;" title="Practice"><i class="fa-solid fa-microphone"></i></button>
                </div>
            </div>
        `).join('');

        displayPanel.innerHTML = `
            <h4 class="grammar-section-title"><i class="fa-solid fa-table-list"></i> ${conj.title}</h4>
            <p class="grammar-section-desc">${conj.desc}</p>
            <div style="display: flex; flex-direction: column; margin-top: 14px;">
                ${tableRowsHtml}
            </div>
        `;
    } else if (activeSubtab === 'syntax') {
        const syn = langData.syntax;
        let examplesHtml = syn.examples.map(ex => `
            <div class="phrase-row-card" style="padding: 10px 14px; margin-bottom: 8px;">
                <div style="display: flex; flex-direction: column;">
                    <span style="font-family: 'Space Grotesk', sans-serif; font-size: 1.1rem; font-weight: 800; color: white;">${ex.target}</span>
                    <span style="font-size: 0.72rem; color: var(--color-secondary); font-style: italic;">Transliteration: ${ex.translit}</span>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <span style="font-size: 0.85rem; color: var(--text-muted);">${ex.translation}</span>
                    <button class="phrase-action-btn listen" data-target="${ex.target}" style="padding: 4px 10px;" title="Listen"><i class="fa-solid fa-volume-high"></i></button>
                    <button class="phrase-action-btn practice" data-target="${ex.target}" data-trans="${ex.translation}" style="padding: 4px 10px;" title="Practice"><i class="fa-solid fa-microphone"></i></button>
                </div>
            </div>
        `).join('');

        displayPanel.innerHTML = `
            <h4 class="grammar-section-title"><i class="fa-solid fa-arrows-split-up-and-left"></i> ${syn.title}</h4>
            <p class="grammar-section-desc">${syn.desc}</p>
            <div class="grammar-syntax-box">
                <div class="grammar-syntax-pattern">${syn.pattern}</div>
                <div style="font-size: 0.85rem; color: var(--text-muted);">Standard sentence construct logic.</div>
            </div>
            <div style="display: flex; flex-direction: column; margin-top: 14px;">
                ${examplesHtml}
            </div>
        `;
    } else if (activeSubtab === 'rules') {
        const rules = langData.rules;
        let rulesHtml = rules.explanations.map(r => `
            <div class="phrase-row-card" style="padding: 12px 16px; margin-bottom: 8px; flex-direction: column; align-items: flex-start; gap: 6px;">
                <span style="font-size: 0.8rem; text-transform: uppercase; color: var(--color-primary); font-weight: 700;">${r.rule}</span>
                <div style="display: flex; justify-content: space-between; width: 100%; align-items: center;">
                    <span style="font-family: 'Space Grotesk', sans-serif; font-size: 1.05rem; font-weight: 700; color: white;">${r.example}</span>
                    <div style="display: flex; gap: 8px;">
                        <button class="phrase-action-btn listen" data-target="${r.example.split(' - ')[0] || r.example}" style="padding: 4px 10px;" title="Listen"><i class="fa-solid fa-volume-high"></i></button>
                    </div>
                </div>
            </div>
        `).join('');

        displayPanel.innerHTML = `
            <h4 class="grammar-section-title"><i class="fa-solid fa-circle-info"></i> ${rules.title}</h4>
            <p class="grammar-section-desc">${rules.desc}</p>
            <div style="display: flex; flex-direction: column; margin-top: 14px;">
                ${rulesHtml}
            </div>
        `;
    }

    // Bind events inside dynamic Grammar panel
    displayPanel.querySelectorAll('.listen').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetBtn = e.target.closest('.listen');
            const targetText = targetBtn.getAttribute('data-target');
            speakText(targetText, state.currentLanguage);
        });
    });

    displayPanel.querySelectorAll('.practice').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetBtn = e.target.closest('.practice');
            const targetText = targetBtn.getAttribute('data-target');
            const transText = targetBtn.getAttribute('data-trans');
            openPronunciationModal(targetText, transText);
        });
    });
}

function renderVocabularyHub() {
    const listContainer = document.getElementById('vocab-pills-list');
    if (!listContainer) return;

    listContainer.innerHTML = '';
    let langVocab = VOCABULARY_DATA[state.currentLanguage];
    if (!langVocab) {
        VOCABULARY_DATA[state.currentLanguage] = {
            greetings: [
                { target: `Bonjour (${state.currentLanguage} Greeting)`, translation: 'Hello / Greetings', translit: 'Greeting' },
                { target: `Good morning`, translation: 'Good morning', translit: 'Good morning' },
                { target: `Good night`, translation: 'Good night', translit: 'Good night' },
                { target: `Goodbye`, translation: 'Goodbye', translit: 'Goodbye' }
            ],
            numbers: [
                { target: `One`, translation: 'One (1)', translit: 'One' },
                { target: `Two`, translation: 'Two (2)', translit: 'Two' },
                { target: `Three`, translation: 'Three (3)', translit: 'Three' },
                { target: `Four`, translation: 'Four (4)', translit: 'Four' }
            ],
            food: [
                { target: `Food`, translation: 'Food / Meal', translit: 'Food' },
                { target: `Water`, translation: 'Water', translit: 'Water' },
                { target: `Fruit`, translation: 'Fruit', translit: 'Fruit' },
                { target: `Bread`, translation: 'Bread', translit: 'Bread' }
            ],
            travel: [
                { target: `House`, translation: 'House / Home', translit: 'House' },
                { target: `Travel`, translation: 'Travel / Journey', translit: 'Travel' },
                { target: `Car`, translation: 'Car', translit: 'Car' },
                { target: `City`, translation: 'City', translit: 'City' }
            ]
        };
        langVocab = VOCABULARY_DATA[state.currentLanguage];
    }

    // Update Video Source
    const videoPlayer = document.getElementById('vocab-video-player');
    if (videoPlayer) {
        const videoSrc = VOCAB_VIDEOS[state.currentLanguage] || 'assets/hindi_demo.webp';
        videoPlayer.src = videoSrc;
    }

    const activeCat = state.activeVocabCategory || 'greetings';
    const words = langVocab[activeCat] || [];

    words.forEach(w => {
        const card = document.createElement('div');
        card.className = 'vocab-word-pill';
        card.innerHTML = `
            <span class="vocab-word-target">${w.target}</span>
            <span style="font-size: 0.72rem; color: var(--color-secondary); font-style: italic;">Translit: ${w.translit}</span>
            <span class="vocab-word-trans">${w.translation}</span>
            <div class="vocab-word-actions">
                <button class="vocab-word-action-btn play" title="Listen"><i class="fa-solid fa-volume-high"></i> Listen</button>
                <button class="vocab-word-action-btn practice" title="Practice"><i class="fa-solid fa-microphone"></i> Practice</button>
            </div>
        `;

        card.querySelector('.play').addEventListener('click', (e) => {
            e.stopPropagation();
            speakText(w.target, state.currentLanguage);
        });

        card.querySelector('.practice').addEventListener('click', (e) => {
            e.stopPropagation();
            openPronunciationModal(w.target, w.translation);
        });

        listContainer.appendChild(card);
    });

    // Populate and render flashcards
    const allWords = [];
    Object.keys(langVocab).forEach(cat => {
        allWords.push(...langVocab[cat]);
    });
    state.flashcardWords = allWords;
    if (state.flashcardIndex >= state.flashcardWords.length) {
        state.flashcardIndex = 0;
    }
    renderFlashcard();
}

function renderFlashcard() {
    const cardEl = document.getElementById('flashcard-element');
    const frontWord = document.getElementById('flashcard-front-word');
    const frontPronunc = document.getElementById('flashcard-front-pronunc');
    const backTrans = document.getElementById('flashcard-back-trans');
    const backExample = document.getElementById('flashcard-back-example');
    const progressEl = document.getElementById('flashcard-progress');
    
    if (!cardEl || !frontWord || !frontPronunc || !backTrans || !backExample || !progressEl) return;
    
    if (!state.flashcardWords || state.flashcardWords.length === 0) {
        frontWord.innerText = "No words";
        frontPronunc.innerText = "";
        backTrans.innerText = "Please select another language";
        backExample.innerText = "";
        progressEl.innerText = "0 / 0";
        return;
    }
    
    // Reset flipped state
    cardEl.classList.remove('flipped');
    
    const wordObj = state.flashcardWords[state.flashcardIndex];
    frontWord.innerText = wordObj.target;
    frontPronunc.innerText = wordObj.translit || "";
    backTrans.innerText = wordObj.translation;
    backExample.innerText = `Learn and repeat: "${wordObj.target}" is pronounced "${wordObj.translit || wordObj.target}"`;
    progressEl.innerText = `${state.flashcardIndex + 1} / ${state.flashcardWords.length}`;
}

function navigateFlashcards(direction) {
    if (!state.flashcardWords || state.flashcardWords.length === 0) return;
    
    state.flashcardIndex = (state.flashcardIndex + direction + state.flashcardWords.length) % state.flashcardWords.length;
    renderFlashcard();
}

async function markFlashcardMastered() {
    if (!state.flashcardWords || state.flashcardWords.length === 0) return;
    
    const wordObj = state.flashcardWords[state.flashcardIndex];
    if (!wordObj) return;
    
    try {
        const response = await fetch(`${API_BASE}/update-xp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ xp_delta: 15 })
        });
        const data = await response.json();
        
        if (data.success) {
            if (state.user) {
                state.user.xp_score = data.profile.xp_score;
                state.user.streak_count = data.profile.streak_count;
                state.user.last_activity_date = data.profile.last_activity_date;
                updateProfileBadges();
            }
            alert(`Awesome! You mastered "${wordObj.target}" and earned +15 XP!`);
            
            // Go to next card
            navigateFlashcards(1);
        } else {
            alert(`Failed to save mastery: ${data.error}`);
        }
    } catch (err) {
        console.error(err);
        // Fallback for offline simulation
        if (state.user) {
            state.user.xp_score = (state.user.xp_score || 0) + 15;
            updateProfileBadges();
        }
        alert(`Mastered "${wordObj.target}"! (+15 XP offline simulated)`);
        navigateFlashcards(1);
    }
}

// --------------------------------------------------------------------------
// Live Peer Chat Room (No Call)
// --------------------------------------------------------------------------
const PEER_PROFILES = {
    'Bengali': [
        { name: 'Priya', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'P' },
        { name: 'John', flag: '🇺🇸', level: 'Beginner', country: 'USA', initial: 'J' },
        { name: 'Aarav', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'A' }
    ],
    'Tamil': [
        { name: 'Karthik', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'K' },
        { name: 'Yuki', flag: '🇯🇵', level: 'Beginner', country: 'Japan', initial: 'Y' },
        { name: 'Chloe', flag: '🇨🇦', level: 'Intermediate', country: 'Canada', initial: 'C' }
    ],
    'Hindi': [
        { name: 'Amit', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'A' },
        { name: 'Elena', flag: '🇷🇺', level: 'Beginner', country: 'Russia', initial: 'E' },
        { name: 'Raj', flag: '🇮🇳', level: 'Advanced', country: 'India', initial: 'R' }
    ],
    'Telugu': [
        { name: 'Srinivas', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'S' },
        { name: 'Emily', flag: '🇬🇧', level: 'Beginner', country: 'UK', initial: 'E' },
        { name: 'Kavitha', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'K' }
    ],
    'Marathi': [
        { name: 'Rohan', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'R' },
        { name: 'Sarah', flag: '🇺🇸', level: 'Beginner', country: 'USA', initial: 'S' },
        { name: 'Sneha', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'S' }
    ],
    'Kannada': [
        { name: 'Manju', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'M' },
        { name: 'Hans', flag: '🇩🇪', level: 'Beginner', country: 'Germany', initial: 'H' },
        { name: 'Shreya', flag: '🇮🇳', level: 'Intermediate', country: 'India', initial: 'S' }
    ],
    'Spanish': [
        { name: 'Sophie', flag: '🇫🇷', level: 'Intermediate', country: 'France', initial: 'S' },
        { name: 'Kenji', flag: '🇯🇵', level: 'Beginner', country: 'Japan', initial: 'K' },
        { name: 'Mateo', flag: '🇪🇸', level: 'Advanced', country: 'Spain', initial: 'M' }
    ],
    'French': [
        { name: 'Diego', flag: '🇲🇽', level: 'Intermediate', country: 'Mexico', initial: 'D' },
        { name: 'Yusuf', flag: '🇹🇷', level: 'Beginner', country: 'Turkey', initial: 'Y' },
        { name: 'Emma', flag: '🇬🇧', level: 'Intermediate', country: 'UK', initial: 'E' }
    ],
    'German': [
        { name: 'Lucas', flag: '🇧🇷', level: 'Intermediate', country: 'Brazil', initial: 'L' },
        { name: 'Min-ji', flag: '🇰🇷', level: 'Beginner', country: 'South Korea', initial: 'M' },
        { name: 'Charlotte', flag: '🇦🇹', level: 'Advanced', country: 'Austria', initial: 'C' }
    ],
    'English': [
        { name: 'John', flag: '🇬🇧', level: 'Intermediate', country: 'UK', initial: 'J' },
        { name: 'Yuki', flag: '🇯🇵', level: 'Beginner', country: 'Japan', initial: 'Y' },
        { name: 'Emma', flag: '🇺🇸', level: 'Advanced', country: 'USA', initial: 'E' }
    ]
};

let peerChatHistory = {};

function renderPeerChatLounge() {
    const titleText = document.getElementById('peer-chat-title-text');
    if (titleText) {
        titleText.innerText = `${state.currentLanguage} Study Group Lounge`;
    }

    const listContainer = document.getElementById('peer-list-container');
    if (!listContainer) return;

    listContainer.innerHTML = '';
    const peers = PEER_PROFILES[state.currentLanguage] || [];

    peers.forEach(peer => {
        const card = document.createElement('div');
        card.className = 'peer-card';
        card.id = `peer-card-${peer.name}`;
        card.innerHTML = `
            <div class="peer-avatar">${peer.initial}</div>
            <div class="peer-info">
                <div class="peer-name-flag">
                    <span>${peer.name} ${peer.flag}</span>
                    <span style="font-size: 0.6rem; color: var(--color-primary); background: rgba(138,92,245,0.1); padding: 1px 4px; border-radius: 4px; font-weight: 700;">${peer.level}</span>
                </div>
                <div class="peer-status-label online" id="peer-status-${peer.name}">
                    <span class="status-dot"></span> <span class="status-text">Online</span>
                </div>
            </div>
        `;
        listContainer.appendChild(card);
    });

    // Check history cache for starter conversations
    if (!peerChatHistory[state.currentLanguage]) {
        const defaultStarterConvs = {
            'Bengali': [
                { senderName: 'Priya', flag: '🇮🇳', text: 'হ্যালো সবাইকে! আজ তোমরা কি শিখছো?', translation: 'Hello everyone! What are you learning today?' },
                { senderName: 'Aarav', flag: '🇮🇳', text: 'হ্যালো প্রিয়া! আমি আজ বাংলা ক্রিয়া রূপসমূহ নিয়ে পড়ছি।', translation: 'Hello Priya! I am reading Bengali verb conjugations today.' }
            ],
            'Tamil': [
                { senderName: 'Karthik', flag: '🇮🇳', text: 'வணக்கம் நண்பர்களே! இன்று தமிழ் எப்படி போகிறது?', translation: 'Hello friends! How is Tamil going today?' },
                { senderName: 'Chloe', flag: '🇨🇦', text: 'வணக்கம் கார்த்திக்! நான் புதிய சொற்களைக் கற்றுக்கொள்கிறேன்.', translation: 'Hello Karthik! I am learning new vocabulary words.' }
            ],
            'Hindi': [
                { senderName: 'Amit', flag: '🇮🇳', text: 'नमस्ते दोस्तों! क्या आज हम व्याकरण का अभ्यास करेंगे?', translation: 'Hello friends! Shall we practice grammar today?' },
                { senderName: 'Elena', flag: '🇷🇺', text: 'हाँ अमित! मुझे संज्ञा के नियमों में सहायता चाहिए।', translation: 'Yes Amit! I need help with noun rules.' }
            ],
            'Telugu': [
                { senderName: 'Srinivas', flag: '🇮🇳', text: 'నమస్కారం అందరికీ! తెలుగు సంభాషణ ప్రాక్టీస్ చేద్దామా?', translation: 'Hello everyone! Shall we practice Telugu conversation?' },
                { senderName: 'Kavitha', flag: '🇮🇳', text: 'అవును శ్రీనివాస్, అది చాలా మంచి ఆలోచన.', translation: 'Yes Srinivas, that is a very good idea.' }
            ],
            'Marathi': [
                { senderName: 'Rohan', flag: '🇮🇳', text: 'नमस्कार मित्रांनो! मराठीचा अभ्यास कसा सुरू आहे?', translation: 'Hello friends! How is the Marathi study going?' },
                { senderName: 'Sneha', flag: '🇮🇳', text: 'खूप छान रोहन! मी आज नवीन शब्द शिकले.', translation: 'Very nice Rohan! I learned new words today.' }
            ],
            'Kannada': [
                { senderName: 'Manju', flag: '🇮🇳', text: 'ನಮಸ್ಕಾರ ಸ್ನೇಹಿತರೇ! ಇಂದು ಕನ್ನಡದಲ್ಲಿ ಏನು ಕಲಿಯುತ್ತಿದ್ದೀರಿ?', translation: 'Hello friends! What are you learning in Kannada today?' },
                { senderName: 'Shreya', flag: '🇮🇳', text: 'ನಮಸ್ಕಾರ ಮಂಜು! ನಾನು ವಾಕ್ಯ ರಚನೆಯನ್ನು ಅಭ್ಯಾಸ ಮಾಡುತ್ತಿದ್ದೇನೆ.', translation: 'Hello Manju! I am practicing sentence structures.' }
            ],
            'Spanish': [
                { senderName: 'Sophie', flag: '🇫🇷', text: '¡Hola a todos! ¿De qué queréis hablar hoy?', translation: 'Hello everyone! What do you want to talk about today?' },
                { senderName: 'Mateo', flag: '🇪🇸', text: '¡Hola Sophie! Estaba repasando el verbo estar.', translation: 'Hello Sophie! I was reviewing the verb estar.' }
            ],
            'French': [
                { senderName: 'Diego', flag: '🇲🇽', text: 'Salut tout le monde! Vous étudiez le français depuis combien de temps?', translation: 'Hi everyone! How long have you been studying French?' },
                { senderName: 'Emma', flag: '🇬🇧', text: 'Salut Diego! Pour moi, ça fait deux mois. C\'est super!', translation: 'Hi Diego! For me, it has been two months. It is great!' }
            ],
            'German': [
                { senderName: 'Lucas', flag: '🇧🇷', text: 'Hallo Leute! Welches Thema lernen wir heute?', translation: 'Hello people! What topic are we learning today?' },
                { senderName: 'Charlotte', flag: '🇦🇹', text: 'Hallo Lucas! Ich glaube, wir üben heute die Wortstellung.', translation: 'Hello Lucas! I think we are practicing word order today.' }
            ],
            'English': [
                { senderName: 'John', flag: '🇬🇧', text: 'Hello everyone! How is your English study going?', translation: 'Hello everyone! How is your English study going?' },
                { senderName: 'Emma', flag: '🇺🇸', text: 'Hi John! I am practicing sentence syntax today.', translation: 'Hi John! I am practicing sentence syntax today.' }
            ]
        };
        peerChatHistory[state.currentLanguage] = defaultStarterConvs[state.currentLanguage] || [
            { senderName: 'Rahul', flag: '🇮🇳', text: `Hello! I am learning ${state.currentLanguage} too!`, translation: `Hello! I am learning ${state.currentLanguage} too!` }
        ];
    }

    renderPeerChatMessages();

    // Bind event listeners for input
    const sendBtn = document.getElementById('peer-chat-send-btn');
    const chatInput = document.getElementById('peer-chat-input');
    
    // Clear old listeners by cloning
    const newSendBtn = sendBtn.cloneNode(true);
    sendBtn.parentNode.replaceChild(newSendBtn, sendBtn);
    
    const newChatInput = chatInput.cloneNode(true);
    chatInput.parentNode.replaceChild(newChatInput, chatInput);

    newSendBtn.addEventListener('click', sendPeerChatMessage);
    newChatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendPeerChatMessage();
        }
    });
}

function renderPeerChatMessages() {
    const container = document.getElementById('peer-chat-messages');
    if (!container) return;

    container.innerHTML = '';
    const history = peerChatHistory[state.currentLanguage] || [];

    history.forEach(msg => {
        const wrapper = document.createElement('div');
        if (msg.senderName) {
            wrapper.className = 'peer-bubble-wrapper peer';
            wrapper.innerHTML = `
                <div class="peer-msg-bubble">
                    <div class="peer-bubble-header">
                        <span>${msg.senderName} ${msg.flag || ''}</span>
                    </div>
                    <p style="margin: 0; font-size: 0.92rem; line-height: 1.4; color: white;">${msg.text}</p>
                    ${msg.translation ? `<p style="margin: 4px 0 0 0; font-size: 0.76rem; color: var(--text-muted); font-style: italic; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 4px;">Trans: ${msg.translation}</p>` : ''}
                </div>
            `;
        } else {
            wrapper.className = 'peer-bubble-wrapper user';
            wrapper.innerHTML = `
                <div class="peer-msg-bubble">
                    <p style="margin: 0; font-size: 0.92rem; line-height: 1.4; color: white;">${msg.text}</p>
                </div>
            `;
        }
        container.appendChild(wrapper);
    });

    container.scrollTop = container.scrollHeight;
}

async function sendPeerChatMessage() {
    const input = document.getElementById('peer-chat-input');
    const text = input.value.trim();
    if (!text) return;

    input.value = '';

    // Push User message
    peerChatHistory[state.currentLanguage].push({
        text: text
    });
    renderPeerChatMessages();

    // Select random peer to reply
    const peers = PEER_PROFILES[state.currentLanguage] || [];
    if (peers.length === 0) return;
    const randomPeer = peers[Math.floor(Math.random() * peers.length)];

    // Set peer to "Typing..." state
    const statusLabel = document.getElementById(`peer-status-${randomPeer.name}`);
    if (statusLabel) {
        statusLabel.className = 'peer-status-label typing';
        statusLabel.querySelector('.status-text').innerText = 'Typing...';
    }

    try {
        const response = await fetch(`${API_BASE}/peer-chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: text,
                language: state.currentLanguage,
                peer_name: randomPeer.name,
                peer_level: randomPeer.level,
                peer_country: randomPeer.country
            })
        });
        const data = await response.json();

        // Simulate typing delay for realistic chat feel
        setTimeout(() => {
            // Restore status label
            if (statusLabel) {
                statusLabel.className = 'peer-status-label online';
                statusLabel.querySelector('.status-text').innerText = 'Online';
            }

            if (data.success) {
                peerChatHistory[state.currentLanguage].push({
                    senderName: randomPeer.name,
                    flag: randomPeer.flag,
                    text: data.reply,
                    translation: data.translation
                });
                renderPeerChatMessages();

                // Speak peer reply aloud if TTS is enabled
                if (document.getElementById('voice-synthesis-toggle').checked) {
                    speakText(data.reply, state.currentLanguage);
                }
            }
        }, 1200);

    } catch (err) {
        console.error(err);
        if (statusLabel) {
            statusLabel.className = 'peer-status-label online';
            statusLabel.querySelector('.status-text').innerText = 'Online';
        }
    }
}
