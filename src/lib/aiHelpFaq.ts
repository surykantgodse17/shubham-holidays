/** Deterministic FAQ matching for AI Help chat (Option 1 — answers only). */

export type ChatLang = "mr" | "hi" | "en";

export type FaqTopic =
  | "flight_booking"
  | "ticket_download"
  | "order_id"
  | "pi_payment_failed"
  | "cancel_refund"
  | "hotel_booking"
  | "mobile_recharge"
  | "pi_payment_how"
  | "flight_price"
  | "office_timing"
  | "child_infant"
  | "id_proof"
  | "luggage"
  | "web_checkin"
  | "contact_us";

const UNKNOWN_MR =
  "माफ करा, हे मला समजलं नाही. खाली Request a Call Back बटन दाबा, आम्ही तुम्हाला कॉल करू.";

const ANSWERS: Record<FaqTopic, Record<ChatLang, string>> = {
  flight_booking: {
    mr: "Flights > From - To निवडा > Date निवडा > Flight निवडा > नाव टाका > Pi ने Payment करा",
    hi: "Flights > From - To चुनें > Date चुनें > Flight चुनें > नाम भरें > Pi से Payment करें",
    en: "Flights > choose From - To > pick Date > select Flight > enter name > Pay with Pi",
  },
  ticket_download: {
    mr: "Flights > My Bookings > Order ID टाका > Download",
    hi: "Flights > My Bookings > Order ID डालें > Download",
    en: "Flights > My Bookings > enter Order ID > Download",
  },
  order_id: {
    mr: "Pi Payment नंतर My Bookings मध्ये दिसतो",
    hi: "Pi Payment के बाद My Bookings में दिखता है",
    en: "After Pi Payment it appears in My Bookings",
  },
  pi_payment_failed: {
    mr: "Pi 3-5 दिवसात तुमच्या Pi Wallet मध्ये परत येतात, Call Back फॉर्म भरा",
    hi: "Pi 3-5 दिनों में आपके Pi Wallet में वापस आ जाते हैं, Call Back फॉर्म भरें",
    en: "Pi returns to your Pi Wallet in 3-5 days — please fill the Call Back form",
  },
  cancel_refund: {
    mr: "Airline नियमाप्रमाणे होईल, Call Back फॉर्म भरा. Refund: Refund Pi मध्ये 5-7 कामाच्या दिवसात तुमच्या Pi Wallet मध्ये येतो",
    hi: "Airline नियमों के अनुसार होगा, Call Back फॉर्म भरें. Refund: Refund Pi में 5-7 कामकाजी दिनों में आपके Pi Wallet में आता है",
    en: "Handled per airline rules — fill the Call Back form. Refund: Refund Pi reaches your Pi Wallet in 5-7 working days",
  },
  hotel_booking: {
    mr: "Hotels > City > Date > Hotel निवडा > तपशील भरा > I Have Paid (admin verify)",
    hi: "Hotels > City > Date > Hotel चुनें > विवरण भरें > I Have Paid (admin verify)",
    en: "Hotels > City > Date > select Hotel > enter details > I Have Paid (admin verify)",
  },
  mobile_recharge: {
    mr: "Mobile Recharge > Number टाका > Plan निवडा > Pi ने Payment करा",
    hi: "Mobile Recharge > Number डालें > Plan चुनें > Pi से Payment करें",
    en: "Mobile Recharge > enter Number > choose Plan > Pay with Pi",
  },
  pi_payment_how: {
    mr: "Pi Wallet उघडा > Payment Confirm करा > Done",
    hi: "Pi Wallet खोलें > Payment Confirm करें > Done",
    en: "Open Pi Wallet > Confirm Payment > Done",
  },
  flight_price: {
    mr: "किंमत Pi मध्ये दाखवली जाईल, रुपये मध्ये नाही",
    hi: "कीमत Pi में दिखाई जाएगी, रुपये में नहीं",
    en: "Price is shown in Pi, not in rupees",
  },
  office_timing: {
    mr: "Office Timing: सकाळी ९:०० ते रात्री ११:५९ पर्यंत\nOffice Timing: 9:00 AM to 11:59 PM",
    hi: "Office Timing: सकाळी ९:०० ते रात्री ११:५९ पर्यंत\nOffice Timing: 9:00 AM to 11:59 PM",
    en: "Office Timing: सकाळी ९:०० ते रात्री ११:५९ पर्यंत\nOffice Timing: 9:00 AM to 11:59 PM",
  },
  child_infant: {
    mr: "हो, 2 वर्षावरील मुलासाठी Ticket लागतं, 2 वर्षाखालील Infant साठी फक्त थोडे Pi",
    hi: "हाँ, 2 साल से ऊपर बच्चे के लिए Ticket लगता है, 2 साल से कम Infant के लिए सिर्फ थोड़े Pi",
    en: "Yes — children over 2 need a Ticket; Infants under 2 need only a small amount of Pi",
  },
  id_proof: {
    mr: "Aadhaar Card / PAN Card / Passport - Airport वर घेऊन जा",
    hi: "Aadhaar Card / PAN Card / Passport - Airport पर ले जाएँ",
    en: "Bring Aadhaar Card / PAN Card / Passport to the Airport",
  },
  luggage: {
    mr: "बहुतेक Flight मध्ये 15kg Check-in + 7kg Cabin, Airline नुसार बदलू शकतं",
    hi: "ज्यादातर Flight में 15kg Check-in + 7kg Cabin, Airline के अनुसार बदल सकता है",
    en: "Most flights allow 15kg Check-in + 7kg Cabin; may vary by Airline",
  },
  web_checkin: {
    mr: "Flight च्या 48 तास आधी Airline च्या Website / App वरून करता येतं",
    hi: "Flight से 48 घंटे पहले Airline की Website / App से कर सकते हैं",
    en: "You can web check-in on the Airline Website / App from 48 hours before the Flight",
  },
  contact_us: {
    mr: "कृपया खाली Talk to Human / Request a Call Back वापरा. फोन, WhatsApp किंवा पत्ता येथे दाखवला जात नाही.",
    hi: "कृपया नीचे Talk to Human / Request a Call Back इस्तेमाल करें. फोन, WhatsApp या पता यहाँ नहीं दिखाया जाता.",
    en: "Please use Talk to Human / Request a Call Back below. No phone, WhatsApp, or address is shown here.",
  },
};

export const QUICK_CHIPS: { label: string; topic: FaqTopic }[] = [
  { label: "Flight Booking कशी करायची?", topic: "flight_booking" },
  { label: "माझं तिकीट कुठे आहे?", topic: "ticket_download" },
  { label: "Pi Payment Failed?", topic: "pi_payment_failed" },
  { label: "Hotel Booking", topic: "hotel_booking" },
  { label: "Refund / Cancel", topic: "cancel_refund" },
  { label: "Contact Us", topic: "contact_us" },
];

export const CALLBACK_SUCCESS_MR =
  "Office Timing: सकाळी ९:०० ते रात्री ११:५९ पर्यंत\nOffice Timing: 9:00 AM to 11:59 PM\nतुमची विनंती नोंदवली आहे, आम्ही तुम्हाला लवकरच कॉल करू.";

const DEVANAGARI = /[\u0900-\u097F]/;
/** Common Marathi-only letters / words that Hindi usually lacks. */
const MARATHI_MARKERS =
  /[\u0933\u0911\u0912]|आहे|कशी|कुठे|टाका|निवडा|दिसतो|परत|येतात|कामाच्या|वाजेपर्यंत|समजलं|दाबा|आम्ही|तुम्हाला|नोंदवली|लवकरच|मुलासाठी|लागतं|घेऊन|बहुतेक|नुसार|बदलू|शकतं|वरून|येतं|माझं|तिकीट|करायची|फॉर्म|भरा/;

export function detectLang(text: string): ChatLang {
  const t = text.trim();
  if (!DEVANAGARI.test(t)) return "en";
  if (MARATHI_MARKERS.test(t)) return "mr";
  return "hi";
}

type Rule = { topic: FaqTopic; patterns: RegExp[] };

const RULES: Rule[] = [
  {
    topic: "flight_booking",
    patterns: [
      /flight\s*booking/i,
      /कशी\s*करायची/,
      /कैसे\s*कर(ें|ूं)/,
      /how\s*(to\s*)?book.*flight/i,
      /book\s*(a\s*)?flight/i,
      /फ्लाइट.*बुक/,
      /तिकीट.*बुक/,
    ],
  },
  {
    topic: "ticket_download",
    patterns: [
      /तिकीट\s*कुठे/,
      /ticket\s*(pdf|download|where)/i,
      /download.*ticket/i,
      /my\s*ticket/i,
      /माझं\s*तिकीट/,
      /मेरा\s*टिकट/,
      /pdf/i,
    ],
  },
  {
    topic: "order_id",
    patterns: [/order\s*id/i, /ऑर्डर\s*id/i, /ऑर्डर\s*आयडी/, /orderid/i],
  },
  {
    topic: "pi_payment_failed",
    patterns: [
      /pi\s*payment\s*fail/i,
      /payment\s*fail/i,
      /पेमेंट\s*फेल/,
      /payment\s*failed/i,
      /failed/i,
    ],
  },
  {
    topic: "cancel_refund",
    patterns: [
      /refund/i,
      /cancel/i,
      /रिफंड/,
      /कॅन्सल/,
      /रद्द/,
      /change.*flight/i,
      /flight\s*cancel/i,
      /flight\s*change/i,
    ],
  },
  {
    topic: "hotel_booking",
    patterns: [/hotel/i, /होटेल/, /होटल/],
  },
  {
    topic: "mobile_recharge",
    patterns: [/recharge/i, /रिचार्ज/, /mobile\s*recharge/i],
  },
  {
    topic: "pi_payment_how",
    patterns: [
      /pi\s*(ने|से)?\s*payment/i,
      /pay\s*with\s*pi/i,
      /payment\s*कस/i,
      /कसं\s*करायचं/,
      /कैसे\s*कर(ें|ूं).*pi/i,
      /how\s*(to\s*)?pay/i,
    ],
  },
  {
    topic: "flight_price",
    patterns: [
      /किंमत/,
      /कीमत/,
      /price/i,
      /cost/i,
      /किती\s*आहे/,
      /how\s*much/i,
      /fare/i,
    ],
  },
  {
    topic: "office_timing",
    patterns: [/office\s*tim/i, /ऑफिस/, /timing/i, /खुले/, /चालू\s*आहे/, /hours/i],
  },
  {
    topic: "child_infant",
    patterns: [/child/i, /infant/i, /मुल/, /बच्च/, /infant/i, /बेबी/i, /baby/i],
  },
  {
    topic: "id_proof",
    patterns: [/id\s*proof/i, /aadhaar/i, /आधार/, /pan\s*card/i, /passport/i, /पासपोर्ट/],
  },
  {
    topic: "luggage",
    patterns: [/luggage/i, /baggage/i, /सामान/, /लगेज/, /cabin/, /check-?in/i, /15\s*kg/i],
  },
  {
    topic: "web_checkin",
    patterns: [/web\s*check/i, /check-?in/i, /चेक\s*इन/, /वेब\s*चेक/],
  },
  {
    topic: "contact_us",
    patterns: [
      /contact/i,
      /संपर्क/,
      /talk\s*to\s*human/i,
      /call\s*back/i,
      /human/i,
      /मदत/,
      /help/i,
    ],
  },
];

export function matchFaqTopic(text: string): FaqTopic | null {
  const q = text.trim();
  if (!q) return null;
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(q))) return rule.topic;
  }
  return null;
}

export function answerFor(topic: FaqTopic, lang: ChatLang): string {
  return ANSWERS[topic][lang];
}

export function replyToUserText(text: string): { lang: ChatLang; topic: FaqTopic | null; answer: string } {
  const lang = detectLang(text);
  const topic = matchFaqTopic(text);
  if (!topic) {
    return { lang, topic: null, answer: UNKNOWN_MR };
  }
  return { lang, topic, answer: answerFor(topic, lang) };
}

/** Never collect these — hard ban copy if user offers them. */
const SENSITIVE =
  /\b(password|otp|card\s*number|cvv|seed|secret\s*words?|mnemonic|private\s*key|पासवर्ड|ओटीपी)\b/i;

export function isSensitiveAsk(text: string): boolean {
  return SENSITIVE.test(text);
}

export function sensitiveRefuse(lang: ChatLang): string {
  if (lang === "hi") {
    return "मैं पासवर्ड, OTP, कार्ड या Pi seed नहीं माँगता। सिर्फ FAQ मदद। Request a Call Back इस्तेमाल करें।";
  }
  if (lang === "en") {
    return "I never ask for password, OTP, card, or Pi seed. FAQ help only — use Request a Call Back.";
  }
  return "मी पासवर्ड, OTP, कार्ड किंवा Pi seed कधीही विचारत नाही. फक्त FAQ मदत — Request a Call Back वापरा.";
}
