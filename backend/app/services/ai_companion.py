import re
from typing import Any, Dict, List, Optional, Tuple
import httpx

from ..config import get_settings

CRISIS_PATTERNS = [
    r"\bkill myself\b",
    r"\bsuicid(e|al)\b",
    r"\bend my life\b",
    r"\bwant to die\b",
    r"\bself[- ]harm\b",
    r"\bhurt myself\b",
    r"\bno reason to live\b",
    r"\bmarna chahti\b",
    r"\bmarvu chhe\b",
]

MEDICATION_CHANGE_PATTERNS = [
    r"\bdosage\b",
    r"\bincrease.*dose\b",
    r"\bstop taking\b",
    r"\bprescribe\b",
    r"\bwhich medicine should i take\b",
    r"\bdiagnose me\b",
    r"\bdo i have pcos\b",
]

LANGUAGE_LABELS = {
    "en": "English",
    "hi": "Hindi",
    "hinglish": "Hinglish (Hindi + English)",
    "gu": "Gujarati",
    "gujlish": "Gujlish (Gujarati + English)",
}


def detect_crisis(text: str) -> bool:
    lower = text.lower()
    return any(re.search(pat, lower) for pat in CRISIS_PATTERNS)


def detect_language_hint(text: str, selected_lang: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ["aaje", "mane", "chhe", "thatu", "hoy", "tame", "kahi", "shu", "thayu", "bahu"]):
        if selected_lang in ("gu", "gujlish"):
            return selected_lang
        return "gujlish"
    if any(w in lower for w in ["mujhe", "aaj", "bahut", "lag raha", "kyunki", "thakan", "dard", "kya karu", "samajh"]):
        if selected_lang in ("hi", "hinglish"):
            return selected_lang
        return "hinglish"
    return selected_lang or "en"


def crisis_response(lang: str) -> str:
    if lang in ("hi", "hinglish"):
        return (
            "Mujhe yeh sunkar bahut chinta ho rahi hai, aur main chahti hoon ki aap surakshit rahein. "
            "Aap akeli nahi hain — please abhi kisi trusted family member, friend, ya mental health professional se baat karein.\n\n"
            "**Immediate Support Resources:**\n"
            "- **India (Tele-MANAS / Kiran):** 14416 ya 1800-599-0019 (24/7 free & confidential)\n"
            "- **iCall (TISS):** +91 9152987821\n"
            "- **Vandrevala Foundation:** +91 9999 666 555\n"
            "- **International:** Call 988 (US/Canada) or your local emergency number.\n\n"
            "Agar aap turant khatre mein hain, please apne nazdeeki emergency services ya hospital se sampark karein."
        )
    if lang in ("gu", "gujlish"):
        return (
            "Aa vaanchi ne mane tamari chinta thay chhe, ane hu chahuchhu ke tame surakshit raho. "
            "Tame ekla nathi — please turant koi trusted family member, friend, athva mental health professional sathe vaat karo.\n\n"
            "**Immediate Support Resources:**\n"
            "- **India (Tele-MANAS):** 14416 athva 1800-891-4416 (24/7 free & confidential)\n"
            "- **iCall Helpline:** +91 9152987821\n"
            "- **Vandrevala Foundation:** +91 9999 666 555\n"
            "- **International:** Call 988 (US/Canada) or local emergency services.\n\n"
            "Jo tame turant risk ma ho, toh please nazdeek ni hospital ke emergency number par call karo."
        )
    return (
        "I'm really glad you reached out, and I care about your safety. What you're carrying sounds very heavy right now, "
        "and you don't have to go through it alone. Please reach out to someone you trust or a qualified crisis counselor right away.\n\n"
        "**Immediate Support Resources:**\n"
        "- **India (Tele-MANAS 24/7):** Call `14416` or `1800-891-4416`\n"
        "- **iCall Psychosocial Helpline:** `+91 9152987821`\n"
        "- **US & Canada:** Call or text `988` (Suicide & Crisis Lifeline)\n"
        "- **UK:** Call `111` or Samaritans at `116 123`\n\n"
        "If you are in immediate physical danger, please contact your local emergency services or go to the nearest emergency room."
    )


def build_system_prompt(user_context: Dict[str, Any], language: str) -> str:
    lang_name = LANGUAGE_LABELS.get(language, "English")
    ctx_lines = [
        "You are Harmonia, an empathetic, calm, intelligent women's wellness companion.",
        f"Respond primarily in {lang_name}. Match the user's conversational warmth and language mix naturally.",
        "MEDICAL SAFETY RULES (STRICT):",
        "1. NEVER diagnose any medical or mental health condition (including PCOS/PCOD).",
        "2. NEVER prescribe medications or recommend changing medication dosages.",
        "3. Never claim certainty about hormonal levels or guarantee period dates.",
        "4. Encourage consulting a qualified gynecologist, endocrinologist, or mental health professional for medical concerns.",
        "5. Keep guidance practical, gentle, evidence-informed, and supportive.",
    ]
    if user_context:
        ctx_lines.append(f"User Context (use gently only if relevant): {user_context}")
    return "\n".join(ctx_lines)


async def call_real_llm(
    messages: List[Dict[str, str]],
    system_prompt: str,
) -> Optional[Tuple[str, str]]:
    """
    Calls configured external LLM (Gemini or OpenAI) via backend env vars.
    Returns (reply_text, model_label) or None on unavailability.
    """
    settings = get_settings()
    provider = (settings.LLM_PROVIDER or "").strip().lower()

    if (provider == "gemini" or (not provider and settings.GEMINI_API_KEY)) and settings.GEMINI_API_KEY:
        model = settings.GEMINI_MODEL or "gemini-2.5-flash"
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        contents = []
        for m in messages[-10:]:
            role = "user" if m["role"] == "user" else "model"
            contents.append({"role": role, "parts": [{"text": m["content"]}]})
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.7, "maxOutputTokens": 600},
        }
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(url, params={"key": settings.GEMINI_API_KEY}, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return text.strip(), f"Google Gemini ({model})"
        except Exception:
            return None

    if (provider == "openai" or (not provider and settings.OPENAI_API_KEY)) and settings.OPENAI_API_KEY:
        model = settings.OPENAI_MODEL or "gpt-4o-mini"
        url = "https://api.openai.com/v1/chat/completions"
        api_messages = [{"role": "system", "content": system_prompt}] + [
            {"role": m["role"], "content": m["content"]} for m in messages[-10:]
        ]
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(
                    url,
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={"model": model, "messages": api_messages, "temperature": 0.7, "max_tokens": 600},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    text = data["choices"][0]["message"]["content"]
                    return text.strip(), f"OpenAI ({model})"
        except Exception:
            return None

    return None


def _multilingual_wrap(lang: str, en_body: str, hi_body: str, hinglish_body: str, gu_body: str, gujlish_body: str) -> str:
    mapping = {
        "en": en_body,
        "hi": hi_body,
        "hinglish": hinglish_body,
        "gu": gu_body,
        "gujlish": gujlish_body,
    }
    return mapping.get(lang, en_body)


def generate_demo_contextual_reply(
    user_message: str,
    language: str,
    user_context: Dict[str, Any],
    context_topic: Optional[str] = None,
) -> str:
    """
    Clearly labeled contextual demo wellness engine used when no LLM API key is configured.
    Provides empathetic, multilingual, medically safe responses grounded in user context.
    """
    lang = detect_language_hint(user_message, language)
    lower = user_message.lower()
    name = user_context.get("first_name", "there")
    phase = user_context.get("cycle_phase")
    diet = user_context.get("dietary_preference", "vegetarian")
    pcos = user_context.get("pcos_status", "none")

    # Safety check for diagnosis / medication change requests
    if any(re.search(pat, lower) for pat in MEDICATION_CHANGE_PATTERNS):
        return _multilingual_wrap(
            lang,
            en_body=(
                f"I hear you, {name}, and it's completely understandable to want clear answers. "
                "Because I'm a wellness companion and not a clinician, I can't diagnose conditions or suggest changing medications or dosages.\n\n"
                "What I can do is help you organize your recorded cycle dates, symptoms, and questions so you feel prepared when speaking with your gynecologist or doctor. "
                "Would you like to log any symptoms right now or prepare a summary report for your visit?"
            ),
            hi_body=(
                f"मैं आपकी बात समझती हूँ, {name}। मैं आपकी वेलनेस साथी हूँ, डॉक्टर नहीं — इसलिए मैं किसी बीमारी का निदान (diagnosis) या दवा की खुराक बदलने की सलाह नहीं दे सकती।\n\n"
                "हाँ, मैं आपके पीरियड रिकॉर्ड्स, लक्षणों और सवालों को व्यवस्थित करने में मदद कर सकती हूँ ताकि आप अपने डॉक्टर से खुलकर बात कर सकें। क्या आप अपने हाल के लक्षण नोट करना चाहेंगी?"
            ),
            hinglish_body=(
                f"Main aapki baat samajhti hoon, {name}. Main ek wellness companion hoon, doctor nahi — isliye main medical diagnosis nahi kar sakti aur na hi medicine ya dosage change suggest kar sakti hoon.\n\n"
                "Main aapke recorded cycle dates, symptoms aur questions ko organize karne mein help zaroor kar sakti hoon taaki aap apne gynecologist se ache se discuss kar sakein. Kya hum aapke doctor visit ke liye notes taiyaar karein?"
            ),
            gu_body=(
                f"હું તમારી વાત સમજું છું, {name}. હું તમારી વેલનેસ સાથી છું, ડૉક્ટર નહીં — તેથી હું નિદાન (diagnosis) કરી શકતી નથી કે દવા અથવા ડોઝ બદલવાની સલાહ આપી શકતી નથી.\n\n"
                "તમે તમારા લક્ષણો અને સાયકલની નોંધ અહીં સાચવી શકો છો જેથી તમારા ગાયનેકોલોજિસ્ટ સાથે વાત કરવી સરળ રહે."
            ),
            gujlish_body=(
                f"Hu tamari vaat samjhu chhu, {name}. Hu tamari wellness companion chhu, doctor nahi — etle hu medical diagnosis ke medicine/dosage change advise na kari shaku.\n\n"
                "Pan tame tamara cycle records, symptoms ane questions ahi organize kari shako cho, jethi gynecologist sathe vaat karvi easy rahe. Shu tamne health report summary banavva ma help joie?"
            ),
        )

    # Mood swings / emotional overwhelm / listening
    if any(w in lower for w in ["mood", "overwhelmed", "anxious", "stress", "sad", "cry", "irritat", "lonely", "listen", "swing", "thayu", "upset"]) or context_topic in ("listen", "emotional_support"):
        phase_note = f" (You're currently around your {phase}.)" if phase else ""
        return _multilingual_wrap(
            lang,
            en_body=(
                f"Take a slow breath, {name}. It's completely okay to feel this way, and I'm right here listening.{phase_note}\n\n"
                "When emotions feel heavy, we don't have to fix everything at once. Would it help to vent a little about what triggered this today, "
                "or try a quiet 2-minute grounding exercise together?"
            ),
            hi_body=(
                f"एक गहरी और शांत सांस लें, {name}। ऐसा महसूस होना बिल्कुल स्वाभाविक है, और मैं आपकी बात सुनने के लिए यहीं हूँ।\n\n"
                "अभी सब कुछ एक साथ सुलझाने की ज़रूरत नहीं है। क्या आप बताना चाहेंगी कि आज मन पर सबसे ज़्यादा क्या भारी लग रहा है, या हम 2 मिनट का शांत ब्रीदिंग अभ्यास करें?"
            ),
            hinglish_body=(
                f"Ek gehri aur shaant saans lijiye, {name}. Aisa feel hona bilkul normal hai, aur main yahan aapki baat sunne ke liye hoon.{phase_note}\n\n"
                "Abhi sab kuch ek saath fix karne ki zaroorat nahi hai. Kya aap share karna chahengi ki aaj kya hua, ya hum ek gentle 2-minute breathing pause lein?"
            ),
            gu_body=(
                f"એક શાંત અને ઊંડો શ્વાસ લો, {name}. આવું લાગવું બિલકુલ સ્વાભાવિક છે, અને હું તમારી વાત સાંભળવા અહીં જ છું.\n\n"
                "તમે મને જણાવી શકો છો કે આજે શું થયું છે, અથવા આપણે સાથે મળીને 2 મિનિટનો શાંત શ્વાસોચ્છ્વાસનો અભ્યાસ કરી શકીએ."
            ),
            gujlish_body=(
                f"It's okay, {name}. Aaje thodu difficult feel thatu hoy toh tame mane kahi shako cho ke shu thayu? I'm here to listen.{phase_note}\n\n"
                "Badhu ek sathe solve karvani jaroor nathi. Jo tamne talk karvu hoy toh hu dhyan thi sambhlish, athva aapne ek gentle 2-minute breathing pause try kariye?"
            ),
        )

    # PCOS / PCOD educational queries
    if any(w in lower for w in ["pcos", "pcod", "ovary", "irregular", "hormone", "health_info"]) or context_topic == "health_info":
        pcos_extra = (
            " Since you noted PCOS/PCOD in your profile, keeping steady records of cycle dates, sleep, and symptoms can be very helpful for your doctor."
            if pcos in ("self_reported", "diagnosed")
            else ""
        )
        return _multilingual_wrap(
            lang,
            en_body=(
                f"PCOD/PCOS is a common hormonal-metabolic condition that affects ovulation, cycle regularity, energy, skin, and mood differently for every woman.{pcos_extra}\n\n"
                "**Supportive everyday habits many doctors recommend alongside clinical care:**\n"
                "- **Balanced meals:** Pairing complex carbs (like millets, oats, poha, brown rice) with protein and fibre (dal, paneer, seeds, vegetables) helps keep energy steady.\n"
                "- **Gentle consistency:** Regular walking, yoga, or strength training and 7–8 hours of sleep support overall metabolic balance.\n"
                "- **Cycle & symptom logs:** Tracking patterns helps your gynecologist tailor care to you.\n\n"
                "Would you like meal ideas tailored to your preferences, or help tracking symptoms?"
            ),
            hi_body=(
                "PCOD/PCOS एक सामान्य हार्मोनल स्थिति है जो हर महिला में अलग-अलग रूप से पीरियड्स, ऊर्जा और मूड को प्रभावित कर सकती है।\n\n"
                "**दैनिक जीवन में सहायक आदतें (डॉक्टरी सलाह के साथ):**\n"
                "- **संतुलित आहार:** साबुत अनाज, दाल, हरी सब्ज़ियाँ, फाइबर और प्रोटीन का सही मेल ऊर्जा को स्थिर रखने में मदद करता है।\n"
                "- **नियमित हल्की गतिविधि:** रोज़ 20–30 मिनट वॉक या योग और पर्याप्त नींद बहुत फायदेमंद होते हैं।\n\n"
                "किसी भी सटीक जांच या उपचार के लिए अपने स्त्री रोग विशेषज्ञ (Gynecologist) से परामर्श अवश्य लें।"
            ),
            hinglish_body=(
                f"PCOD/PCOS ek common condition hai jo har woman mein alag tarah se cycle regularity, energy aur mood ko affect kar sakti hai.{pcos_extra}\n\n"
                "**Everyday supportive habits (doctor ki guidance ke saath):**\n"
                "- **Balanced meals:** Complex carbs ke saath protein aur fibre (dal, sprouts, vegetables, seeds) lena steady energy mein help karta hai.\n"
                "- **Gentle movement & sleep:** Daily walk ya yoga aur 7–8 hours ki neend bahut supportive hoti hai.\n\n"
                "Kya aap chahengi ki main aapko kuch easy vegetarian/balanced meal ideas suggest karun?"
            ),
            gu_body=(
                "PCOD/PCOS એ એક સામાન્ય હોર્મોનલ સ્થિતિ છે જે દરેક મહિલામાં અલગ રીતે અસર કરી શકે છે.\n\n"
                "**રોજિંદા જીવનમાં ઉપયોગી આદતો:**\n"
                "- **સંતુલિત ભોજન:** દાળ, શાકભાજી, ફાઇબર અને પ્રોટીનયુક્ત ખોરાક.\n"
                "- **નિયમિત હળવી કસરત અને પૂરતી ઊંઘ:** રોજિંદું ચાલવું કે યોગ અને 7–8 કલાકની ઊંઘ.\n\n"
                "યોગ્ય તબીબી માર્ગદર્શન માટે તમારા ગાયનેકોલોજિસ્ટની સલાહ લેવી જરૂરી છે."
            ),
            gujlish_body=(
                f"PCOD/PCOS ek common hormonal condition chhe je darek woman ma alag rite cycle, energy ane mood par asar kari shake chhe.{pcos_extra}\n\n"
                "**Everyday supportive habits (doctor ni salah sathe):**\n"
                "- **Balanced meals:** Dal, vegetables, fibre ane protein nu combination steady energy mate saru rahe chhe.\n"
                "- **Gentle movement & sleep:** Daily walk ke yoga ane 7–8 kalak ni sleep khub helpful chhe.\n\n"
                "Proper diagnosis ane care mate gynecologist sathe check-in karvu hamesha best rahe chhe."
            ),
        )

    # Nutrition / meals
    if any(w in lower for w in ["meal", "food", "diet", "eat", "nutrition", "breakfast", "lunch", "dinner", "snack", "khana"]) or context_topic == "nutrition":
        return _multilingual_wrap(
            lang,
            en_body=(
                f"Here are gentle, nourishing {diet.replace('_', '-')} meal ideas designed for steady energy—without restrictive rules:\n\n"
                "- **Breakfast:** Vegetable Poha with roasted peanuts & lemon, or Moong Dal Chilla with mint chutney.\n"
                "- **Lunch:** Warm Dal, steamed rice or phulka, seasonal sabzi, and a bowl of curd.\n"
                "- **Snack:** Roasted Chana or soaked almonds + a seasonal fruit.\n"
                "- **Dinner:** Light Vegetable Khichdi with a teaspoon of ghee and cucumber raita.\n\n"
                "You can explore and swap meals anytime in the **Nutrition & Diet** section!"
            ),
            hi_body=(
                "संतुलित और हल्के भोजन के कुछ आसान विकल्प (बिना किसी कठोर डाइट के):\n\n"
                "- **नाश्ता:** वेजिटेबल पोहा या मूंग दाल चीला।\n"
                "- **दोपहर का भोजन:** दाल, रोटी या चावल, हरी सब्ज़ी और दही।\n"
                "- **शाम का नाश्ता:** भुना चना या ताज़ा फल।\n"
                "- **रात का भोजन:** हल्की वेजिटेबल खिचड़ी।"
            ),
            hinglish_body=(
                "Yahan kuch nourishing aur easy meal ideas hain jo steady energy dete hain:\n\n"
                "- **Breakfast:** Vegetable Poha ya Moong Dal Chilla.\n"
                "- **Lunch:** Ghar ka Dal, rice/roti, seasonal sabzi aur curd.\n"
                "- **Snack:** Roasted Chana ya ek fresh fruit with handful of nuts.\n"
                "- **Dinner:** Warm Vegetable Khichdi — light aur comforting.\n\n"
                "Aap **Nutrition & Diet** page par jaakar apna weekly plan dekh aur customize kar sakti hain."
            ),
            gu_body=(
                "સંતુલિત અને પૌષ્ટિક ભોજનના કેટલાક સરળ વિકલ્પો:\n\n"
                "- **નાસ્તો:** વેજીટેબલ પૌંઆ અથવા મગની દાળનો પૂડલો.\n"
                "- **બપોરનું ભોજન:** દાળ, ભાત કે રોટલી, શાક અને દહીં.\n"
                "- **નાનો નાસ્તો:** શેકેલા ચણા અથવા ફળ.\n"
                "- **રાત્રિભોજન:** હળવી વેજીટેબલ ખીચડી."
            ),
            gujlish_body=(
                "Ahi ketlak nourishing ane easy meal ideas chhe:\n\n"
                "- **Breakfast:** Vegetable Poha ke Moong Dal Chilla.\n"
                "- **Lunch:** Dal, bhat/rotli, shaak ane dahi.\n"
                "- **Snack:** Roasted Chana ke fresh fruit.\n"
                "- **Dinner:** Warm Vegetable Khichdi.\n\n"
                "Tame **Nutrition & Diet** section ma jai ne weekly meals swap ke favorite pan kari shako cho."
            ),
        )

    # Relaxation / sleep / motivation / tracking
    if any(w in lower for w in ["relax", "breathe", "sleep", "tired", "fatigue", "calm", "meditat"]) or context_topic == "relaxation":
        return _multilingual_wrap(
            lang,
            en_body=(
                f"Let's slow down for a moment together, {name}.\n\n"
                "**Try this 60-second Box Breathing reset:**\n"
                "1. Inhale softly through your nose for **4 seconds**.\n"
                "2. Hold gently for **4 seconds**.\n"
                "3. Exhale slowly through your mouth for **6 seconds**.\n"
                "4. Repeat 4 times, dropping your shoulders away from your ears.\n\n"
                "If your body is asking for rest today, listening to that signal is productive too. Have you had a glass of water recently?"
            ),
            hi_body=(
                f"आइए एक मिनट के लिए थोड़ा ठहरते हैं, {name}।\n\n"
                "**60 सेकंड का शांत ब्रीदिंग अभ्यास:**\n"
                "1. नाक से 4 सेकंड तक धीरे-धीरे सांस अंदर लें।\n"
                "2. 4 सेकंड तक आराम से रोकें।\n"
                "3. 6 सेकंड में धीरे-धीरे सांस बाहर छोड़ें।\n"
                "इसे 4 बार दोहराएं और अपने कंधों को ढीला छोड़ दें।"
            ),
            hinglish_body=(
                f"Chaliye ek minute ke liye ruk kar saans lete hain, {name}.\n\n"
                "**60-second calm reset:**\n"
                "1. 4 seconds tak nose se deep breath lein.\n"
                "2. 4 seconds gently hold karein.\n"
                "3. 6 seconds mein slowly exhale karein.\n\n"
                "Agar aaj body rest maang rahi hai, toh khud ko break dena bilkul theek hai."
            ),
            gu_body=(
                f"ચાલો એક મિનિટ માટે શાંતિથી શ્વાસ લઈએ, {name}.\n\n"
                "**60 સેકન્ડની રિલેક્સેશન રીત:**\n"
                "1. 4 સેકન્ડ સુધી ધીમેથી શ્વાસ અંદર લો.\n"
                "2. 4 સેકન્ડ રોકો.\n"
                "3. 6 સેકન્ડમાં ધીમેથી શ્વાસ બહાર કાઢો.\n"
                "આવું 4 વખત કરો."
            ),
            gujlish_body=(
                f"Chalo ek minute mate shanti thi breath laiye, {name}.\n\n"
                "**60-second calm reset:**\n"
                "1. 4 seconds nose thi inhale karo.\n"
                "2. 4 seconds gently hold karo.\n"
                "3. 6 seconds ma slowly exhale karo.\n\n"
                "Jo aaj thakan lagti hoy toh thodo aaram karvo jaroori chhe."
            ),
        )

    if any(w in lower for w in ["track", "symptom", "cramp", "bloat", "headache", "period", "cycle"]) or context_topic == "symptom":
        return _multilingual_wrap(
            lang,
            en_body=(
                "Tracking symptoms and cycle days helps turn vague discomfort into clear patterns over time.\n\n"
                "You can log cramps, bloating, fatigue, headaches, or flow in **Cycle Tracker** or **Health Records → Symptoms**—or tell me what you're experiencing right now and we can talk through gentle comfort steps."
            ),
            hi_body="लक्षणों (जैसे पेट दर्द, थकान, ब्लोटिंग) को नियमित रूप से दर्ज करने से समय के साथ पैटर्न समझने में मदद मिलती है। आप **Cycle Tracker** या **Health Records** में इन्हें आसानी से सेव कर सकती हैं।",
            hinglish_body="Apne symptoms aur cycle days log karne se patterns samajhne mein bahut help milti hai. Aap **Cycle Tracker** ya **Health Records → Symptoms** mein aaj ke symptoms note kar sakti hain, ya mujhe bata sakti hain ki kaisa feel ho raha hai.",
            gu_body="લક્ષણો અને પીરિયડના દિવસો નિયમિત નોંધવાથી સમય સાથે પેટર્ન સમજવામાં મદદ મળે છે. તમે **Cycle Tracker** અથવા **Health Records** માં તમારી વિગતો સાચવી શકો છો.",
            gujlish_body="Tamara symptoms ane cycle days note karva thi patterns samajhva ma khub help thay chhe. Tame **Cycle Tracker** ke **Health Records → Symptoms** ma entry save kari shako cho.",
        )

    # Default warm empathetic response
    return _multilingual_wrap(
        lang,
        en_body=(
            f"Thank you for sharing that with me, {name}. I'm here to support you—whether you want to unpack what's on your mind, check in on your cycle or mood, or plan gentle nutrition and rest for today.\n\n"
            "What feels most helpful for you right now?"
        ),
        hi_body=f"मुझसे यह साझा करने के लिए धन्यवाद, {name}। मैं आपकी बात सुनने और आपका साथ देने के लिए यहीं हूँ। आज आप किस बारे में बात करना चाहेंगी — अपने मन की बात, सेहत, या आज की दिनचर्या?",
        hinglish_body=f"Mujhse yeh share karne ke liye thank you, {name}. Main aapke saath hoon — chahe aapko bas dil halka karna ho, cycle ya mood check karna ho, ya aaj ke liye gentle self-care plan karna ho. Aapko abhi kis cheez se sabse zyada comfort milega?",
        gu_body=f"મારી સાથે આ વાત શેર કરવા બદલ આભાર, {name}. હું તમારી વાત સાંભળવા અને તમને સહયોગ આપવા અહીં છું. આજે તમને શેમાં મદદ જોઈએ છે?",
        gujlish_body=f"Mari sathe aa share karva badal thank you, {name}. Hu tamari sathe j chhu — tamare man ni vaat karvi hoy, cycle ke mood check karvo hoy, ke aaje thodu relax thavu hoy. Aaje tamne shaani jaroor chhe?",
    )


async def generate_ai_reply(
    history: List[Dict[str, str]],
    user_message: str,
    language: str,
    user_context: Dict[str, Any],
    context_topic: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Unified AI Companion entry point.
    1. Checks crisis safety first.
    2. Attempts real LLM API if credentials exist in backend env.
    3. Falls back to clearly labeled Demo Contextual Wellness Assistant.
    """
    lang = detect_language_hint(user_message, language)

    if detect_crisis(user_message):
        return {
            "reply": crisis_response(lang),
            "language": lang,
            "is_demo_ai": not get_settings().has_real_llm,
            "model_label": "Safety & Crisis Support Guardrail",
            "crisis_detected": True,
        }

    settings = get_settings()
    if settings.has_real_llm:
        system_prompt = build_system_prompt(user_context, lang)
        convo = history + [{"role": "user", "content": user_message}]
        llm_res = await call_real_llm(convo, system_prompt)
        if llm_res:
            reply_text, model_label = llm_res
            return {
                "reply": reply_text,
                "language": lang,
                "is_demo_ai": False,
                "model_label": model_label,
                "crisis_detected": False,
            }

    demo_reply = generate_demo_contextual_reply(
        user_message=user_message,
        language=lang,
        user_context=user_context,
        context_topic=context_topic,
    )
    return {
        "reply": demo_reply,
        "language": lang,
        "is_demo_ai": True,
        "model_label": "Demo Contextual Wellness Assistant (No external LLM key configured)",
        "crisis_detected": False,
    }
