/** Deterministic FAQ matching for AI Help chat (Option 1 — answers only). */

export type ChatLang = "mr" | "hi" | "en";

export type FaqTopic =
  | "about_us"
  | "support_timing"
  | "pi_payment_how"
  | "flight_booking"
  | "ticket_pnr"
  | "hotel_booking"
  | "bus_booking"
  | "mobile_recharge"
  | "bill_payment"
  | "wrong_number"
  | "pi_payment_failed"
  | "cancel_refund"
  | "refund_days"
  | "flight_price"
  | "id_proof"
  | "contact_us";

const UNKNOWN: Record<ChatLang, string> = {
  mr: "माफ करा, हे मला समजलं नाही. खाली Talk to Human / Request a Call Back वापरा.",
  hi: "माफ़ कीजिए, यह मुझे समझ नहीं आया। नीचे Talk to Human / Request a Call Back इस्तेमाल करें।",
  en: "Sorry, I am not sure about that. Please use Talk to Human / Request a Call Back below.",
};

const ANSWERS: Record<FaqTopic, Record<ChatLang, string>> = {
  about_us: {
    mr: "Shubham Holidays हे travel आणि utility services अ‍ॅप आहे. Services: Flights, Hotels, Bus Booking, Mobile Recharge, Bill Payment, Finance. Website: https://shubham-holidays.com/",
    hi: "Shubham Holidays एक travel और utility services ऐप है. Services: Flights, Hotels, Bus Booking, Mobile Recharge, Bill Payment, Finance. Website: https://shubham-holidays.com/",
    en: "Shubham Holidays is a travel and utility services app. Services: Flights, Hotels, Bus Booking, Mobile Recharge, Bill Payment, Finance. Website: https://shubham-holidays.com/",
  },
  support_timing: {
    mr: "सपोर्टची नेमकी वेळ इथे सांगता येत नाही. कृपया Talk to Human / Request a Call Back वापरा.",
    hi: "सपोर्ट का पक्का समय यहाँ नहीं बताया जा सकता। कृपया Talk to Human / Request a Call Back इस्तेमाल करें।",
    en: "Support timing is not listed in this FAQ. I cannot state a specific support time. Please use Talk to Human / Request a Call Back.",
  },
  pi_payment_how: {
    mr: "Payment Pi coin मध्ये Pi Browser द्वारे स्वीकारले जाते. App Pi Browser मध्ये उघडा आणि Pi ने sign in करा. Service निवडल्यानंतर Pi Wallet मध्ये payment confirm करा. Pi Wallet passphrase कोणालाही देऊ नका. आम्ही ती कधीही विचारत नाही.",
    hi: "Payment Pi coin में Pi Browser के ज़रिए स्वीकार किया जाता है. App Pi Browser में खोलें और Pi से sign in करें. Service चुनने के बाद Pi Wallet में payment confirm करें. Pi Wallet passphrase किसी को न दें. हम इसे कभी नहीं माँगते.",
    en: "Payment is accepted in Pi coin through Pi Browser. Open the app in Pi Browser and sign in with Pi. After selecting a service, confirm payment in Pi Wallet. Do not share Pi Wallet passphrase with anyone. We never ask for it.",
  },
  flight_booking: {
    mr: "1. Flights उघडा, From, To, Date आणि Passengers निवडा. 2. Flight निवडा, ID proof वर जसे आहे तसेच passenger name भरा. 3. Pi ने pay करा आणि confirm करा. 4. Successful payment नंतर Ticket/PNR My Bookings मध्ये दिसते.",
    hi: "1. Flights खोलें, From, To, Date और Passengers चुनें. 2. Flight चुनें, ID proof पर जैसा है वैसा ही passenger name भरें. 3. Pi से pay करें और confirm करें. 4. Successful payment के बाद Ticket/PNR My Bookings में दिखता है.",
    en: "1. Open Flights, select From, To, Date and Passengers. 2. Select flight, fill passenger name exactly as on ID proof. 3. Pay with Pi and confirm. 4. Ticket/PNR is shown in My Bookings after successful payment.",
  },
  ticket_pnr: {
    mr: "Successful payment नंतर Ticket/PNR My Bookings मध्ये दिसते. मी PNR किंवा ticket status इथे शोधू शकत नाही. खात्री नसेल तर Talk to Human / Request a Call Back वापरा.",
    hi: "Successful payment के बाद Ticket/PNR My Bookings में दिखता है. मैं PNR या ticket status यहाँ नहीं बता सकता. पक्का न हो तो Talk to Human / Request a Call Back इस्तेमाल करें.",
    en: "Ticket/PNR is shown in My Bookings after successful payment. I cannot look up a PNR or ticket status here. If unsure, use Talk to Human / Request a Call Back.",
  },
  hotel_booking: {
    mr: "1. Hotels उघडा, City, Check-in, Check-out आणि Guests निवडा. 2. Hotel आणि room निवडा, guest details भरा. 3. Pi ने pay करा. Voucher My Bookings मध्ये दिसते. 4. Hotel check-in वेळी ID proof सोबत ठेवा.",
    hi: "1. Hotels खोलें, City, Check-in, Check-out और Guests चुनें. 2. Hotel और room चुनें, guest details भरें. 3. Pi से pay करें. Voucher My Bookings में दिखता है. 4. Hotel check-in पर ID proof साथ रखें.",
    en: "1. Open Hotels, select City, Check-in, Check-out and Guests. 2. Select hotel and room, fill guest details. 3. Pay with Pi. Voucher is shown in My Bookings. 4. Carry ID proof at hotel check-in.",
  },
  bus_booking: {
    mr: "1. Bus उघडा, From, To आणि Date निवडा. 2. Bus आणि seat निवडा, passenger details भरा. 3. Pi ने pay करा. Ticket My Bookings मध्ये दिसते. 4. Departure च्या 30 मिनिटे आधी boarding point वर पोहोचा.",
    hi: "1. Bus खोलें, From, To और Date चुनें. 2. Bus और seat चुनें, passenger details भरें. 3. Pi से pay करें. Ticket My Bookings में दिखता है. 4. Departure से 30 मिनट पहले boarding point पर पहुँचें.",
    en: "1. Open Bus, select From, To and Date. 2. Select bus and seat, fill passenger details. 3. Pay with Pi. Ticket is shown in My Bookings. 4. Reach boarding point 30 minutes before departure.",
  },
  mobile_recharge: {
    mr: "1. Mobile number काळजीपूर्वक टाका. 2. Plan निवडा. 3. Pi ने pay करा. Status My Orders / History मध्ये दिसते. चुकीच्या नंबरवर recharge reverse होत नाही.",
    hi: "1. Mobile number ध्यान से डालें. 2. Plan चुनें. 3. Pi से pay करें. Status My Orders / History में दिखता है. गलत नंबर पर recharge reverse नहीं होता.",
    en: "1. Enter mobile number carefully. 2. Select plan. 3. Pay with Pi. Status is shown in My Orders / History. Wrong number recharge cannot be reversed.",
  },
  bill_payment: {
    mr: "1. Consumer number काळजीपूर्वक टाका. 2. Bill amount तपासा. 3. Pi ने pay करा. Status My Orders / History मध्ये दिसते.",
    hi: "1. Consumer number ध्यान से डालें. 2. Bill amount जाँचें. 3. Pi से pay करें. Status My Orders / History में दिखता है.",
    en: "1. Enter consumer number carefully. 2. Check bill amount. 3. Pay with Pi. Status is shown in My Orders / History.",
  },
  wrong_number: {
    mr: "चुकीच्या नंबरवर recharge reverse होत नाही. खात्री नसेल तर Talk to Human / Request a Call Back वापरा.",
    hi: "गलत नंबर पर recharge reverse नहीं होता. पक्का न हो तो Talk to Human / Request a Call Back इस्तेमाल करें.",
    en: "Wrong number recharge cannot be reversed. If unsure, use Talk to Human / Request a Call Back.",
  },
  pi_payment_failed: {
    mr: "लगेच पुन्हा पैसे भरू नका. आधी My Bookings / My Orders मधील स्थिती तपासा. Pi व्यवहाराचा स्क्रीनशॉट घ्या आणि सपोर्टशी संपर्क साधा. बुकिंग निश्चित झाले नसेल तर रक्कम परत केली जाईल. परताव्यासाठी किती दिवस लागतील, हे इथे सांगता येत नाही. कृपया Talk to Human / Request a Call Back वापरा.",
    hi: "तुरंत दोबारा भुगतान न करें। पहले My Bookings / My Orders में स्थिति जाँचें। Pi लेनदेन का स्क्रीनशॉट लें और सपोर्ट से संपर्क करें। बुकिंग पक्की न हुई हो तो राशि वापस की जाएगी। रिफंड कितने दिनों में आएगा, यह यहाँ नहीं बताया जा सकता। कृपया Talk to Human / Request a Call Back इस्तेमाल करें।",
    en: "Do not pay again immediately. Check My Bookings / My Orders status first. Take a screenshot of the Pi transaction and contact support. If the booking is not confirmed, the amount will be refunded. The number of working days for that refund is not listed in this FAQ. Please use Talk to Human / Request a Call Back.",
  },
  cancel_refund: {
    mr: "फ्लाइटचा परतावा एअरलाइनच्या नियमांवर अवलंबून असतो. रद्द करण्याचे शुल्क लागू होऊ शकते. हॉटेलचा परतावा हॉटेलच्या धोरणावर अवलंबून असतो. बसचा परतावा बस ऑपरेटरच्या धोरणावर अवलंबून असतो. मंजूर परतावा किती दिवसांत येईल, हे इथे सांगता येत नाही. रद्द करण्यासाठी My Bookings मध्ये जा किंवा सपोर्टशी संपर्क साधा. खात्री नसेल तर Talk to Human / Request a Call Back वापरा.",
    hi: "फ्लाइट का रिफंड एयरलाइन के नियमों पर निर्भर करता है। रद्द करने का शुल्क लग सकता है। होटल का रिफंड होटल की नीति पर निर्भर करता है। बस का रिफंड बस ऑपरेटर की नीति पर निर्भर करता है। मंजूर रिफंड कितने दिनों में आएगा, यह यहाँ नहीं बताया जा सकता। रद्द करने के लिए My Bookings में जाएँ या सपोर्ट से संपर्क करें। पक्का न हो तो Talk to Human / Request a Call Back इस्तेमाल करें।",
    en: "Flight refund depends on airline rules. Cancellation charge may apply. Hotel refund depends on hotel policy. Bus refund depends on bus operator policy. The number of working days for an approved refund is not listed in this FAQ. For cancellation, go to My Bookings or contact support. If unsure, use Talk to Human / Request a Call Back.",
  },
  refund_days: {
    mr: "परतावा किती दिवसांत येईल, हे इथे सांगता येत नाही. कृपया Talk to Human / Request a Call Back वापरा.",
    hi: "रिफंड कितने दिनों में आएगा, यह यहाँ नहीं बताया जा सकता। कृपया Talk to Human / Request a Call Back इस्तेमाल करें।",
    en: "The number of working days for a refund is not listed in this FAQ. I cannot state a specific refund-day count. Please use Talk to Human / Request a Call Back.",
  },
  flight_price: {
    mr: "मी किंमत, availability, PNR, ticket status किंवा refund status शोधू शकत नाही. Service screen तपासा, किंवा Talk to Human / Request a Call Back वापरा.",
    hi: "मैं कीमत, availability, PNR, ticket status या refund status नहीं बता सकता. Service screen जाँचें, या Talk to Human / Request a Call Back इस्तेमाल करें.",
    en: "I cannot invent a price, availability, PNR, ticket status, or refund status. Please check the service screen, or use Talk to Human / Request a Call Back.",
  },
  id_proof: {
    mr: "Flight साठी passenger name ID proof वर जसे आहे तसेच भरा. Hotel check-in वेळी ID proof सोबत ठेवा.",
    hi: "Flight के लिए passenger name ID proof पर जैसा है वैसा ही भरें. Hotel check-in पर ID proof साथ रखें.",
    en: "For a flight, fill passenger name exactly as on ID proof. Carry ID proof at hotel check-in.",
  },
  contact_us: {
    mr: "कृपया खाली Talk to Human / Request a Call Back वापरा. फोन, WhatsApp किंवा पत्ता येथे दाखवला जात नाही.",
    hi: "कृपया नीचे Talk to Human / Request a Call Back इस्तेमाल करें. फोन, WhatsApp या पता यहाँ नहीं दिखाया जाता.",
    en: "Please use Talk to Human / Request a Call Back below. No phone, WhatsApp, or address is shown here.",
  },
};

export const QUICK_CHIPS: { label: string; topic: FaqTopic }[] = [
  { label: "Flight Booking कशी करायची?", topic: "flight_booking" },
  { label: "माझं तिकीट / PNR कुठे आहे?", topic: "ticket_pnr" },
  { label: "Pi Payment Failed?", topic: "pi_payment_failed" },
  { label: "Hotel Booking", topic: "hotel_booking" },
  { label: "Bus Booking", topic: "bus_booking" },
  { label: "Refund / Cancel", topic: "cancel_refund" },
  { label: "Contact Us", topic: "contact_us" },
];

export const CALLBACK_SUCCESS_MR =
  "तुमची विनंती नोंदवली आहे, आम्ही तुम्हाला लवकरच कॉल करू.";

const DEVANAGARI = /[\u0900-\u097F]/;
/** Common Marathi-only letters / words that Hindi usually lacks. */
const MARATHI_MARKERS =
  /[\u0933\u0911\u0912]|आहे|कशी|कुठे|टाका|निवडा|दिसते|दिसतो|करायची|समजलं|वापरा|माझं|तिकीट|काय|झाले|नाही|मध्ये|साठी|वेळ|किती|दिवस|उघडा|भरा|सोबत|ठेवा|पोहोचा|काळजीपूर्वक|चुकीच्या|लगेच|पुन्हा|आधी|घ्या|शकत|नाहीये/;
const HINDI_MARKERS =
  /है|कैसे|क्या|कहाँ|कहां|डालें|चुनें|दिखता|करें|मेरा|टिकट|गया|नहीं|में|लिए|समय|कितने|दिन|खोलें|भरें|साथ|रखें|पहुँचें|ध्यान|गलत|तुरंत|दोबारा|पहले|लें|सकता/;

export function detectLang(text: string): ChatLang {
  const t = text.trim();
  if (!DEVANAGARI.test(t)) return "en";
  if (MARATHI_MARKERS.test(t) && !HINDI_MARKERS.test(t)) return "mr";
  if (HINDI_MARKERS.test(t) && !MARATHI_MARKERS.test(t)) return "hi";
  if (MARATHI_MARKERS.test(t)) return "mr";
  return "hi";
}

type Rule = { topic: FaqTopic; patterns: RegExp[] };

const RULES: Rule[] = [
  {
    topic: "refund_days",
    patterns: [
      /how\s*many\s*(working\s*)?days/i,
      /refund.{0,40}(days?|working)/i,
      /(days?|working).{0,40}refund/i,
      /किती\s*(कामाचे\s*)?दिवस/,
      /कितने\s*(कामकाजी\s*)?दिन/,
      /रिफंड.{0,30}दिवस/,
      /रिफंड.{0,30}दिन/,
    ],
  },
  {
    topic: "support_timing",
    patterns: [
      /support\s*tim/i,
      /office\s*tim/i,
      /support\s*hours/i,
      /opening\s*hours/i,
      /\bhours\b/i,
      /\btiming\b/i,
      /ऑफिस/,
      /सपोर्ट.{0,20}(वेळ|समय|टाइम)/,
      /(वेळ|समय).{0,20}(सपोर्ट|support|office)/i,
      /खुले/,
      /चालू\s*आहे/,
    ],
  },
  {
    topic: "pi_payment_failed",
    patterns: [
      /pi\s*payment\s*fail/i,
      /payment\s*fail/i,
      /payment\s*failed/i,
      /पेमेंट\s*फेल/,
      /पेमेंट.{0,20}(फेल|fail)/i,
      /pi.{0,20}(कट|deduct|कपात)/i,
      /deducted/i,
      /failed/i,
    ],
  },
  {
    topic: "wrong_number",
    patterns: [
      /wrong\s*(number|mobile|recharge)/i,
      /चुकीच[ाीे]\s*नंबर/,
      /गलत\s*नंबर/,
      /cannot\s*be\s*reversed/i,
      /reverse/i,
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
      /कैंसल/,
      /change.*flight/i,
      /flight\s*cancel/i,
      /flight\s*change/i,
    ],
  },
  {
    topic: "bill_payment",
    patterns: [
      /bill\s*pay/i,
      /pay\s*(a\s*)?bill/i,
      /बिल\s*पेमेंट/,
      /बिल\s*भरणा/,
      /consumer\s*number/i,
      /बिल/,
    ],
  },
  {
    topic: "mobile_recharge",
    patterns: [/recharge/i, /रिचार्ज/, /mobile\s*recharge/i, /मोबाइल/],
  },
  {
    topic: "bus_booking",
    patterns: [/bus/i, /बस/],
  },
  {
    topic: "hotel_booking",
    patterns: [/hotel/i, /होटेल/, /होटल/],
  },
  {
    topic: "ticket_pnr",
    patterns: [
      /तिकीट\s*कुठे/,
      /टिकट\s*कहाँ/,
      /ticket\s*(pdf|download|where|status)/i,
      /download.*ticket/i,
      /my\s*ticket/i,
      /माझं\s*तिकीट/,
      /मेरा\s*टिकट/,
      /\bpnr\b/i,
      /pdf/i,
    ],
  },
  {
    topic: "flight_booking",
    patterns: [
      /flight\s*booking/i,
      /how\s*(to\s*)?book.*flight/i,
      /book\s*(a\s*)?flight/i,
      /फ्लाइट.*बुक/,
      /तिकीट.*बुक/,
      /टिकट.*बुक/,
      /flight/i,
      /फ्लाइट/,
    ],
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
      /passphrase/i,
      /pi\s*wallet/i,
      /pi\s*browser/i,
    ],
  },
  {
    topic: "flight_price",
    patterns: [
      /किंमत/,
      /कीमत/,
      /\bprice\b/i,
      /\bcost\b/i,
      /किती\s*आहे/,
      /how\s*much/i,
      /\bfare\b/i,
      /availability/i,
      /उपलब्ध/,
    ],
  },
  {
    topic: "id_proof",
    patterns: [/id\s*proof/i, /aadhaar/i, /आधार/, /pan\s*card/i, /passport/i, /पासपोर्ट/],
  },
  {
    topic: "about_us",
    patterns: [
      /about\s*(us|shubham)/i,
      /what\s*(is|services)/i,
      /services/i,
      /काय\s*आहे/,
      /क्या\s*है/,
      /सेवा/,
      /website/i,
      /shubham\s*holidays/i,
    ],
  },
  {
    topic: "contact_us",
    patterns: [
      /contact/i,
      /संपर्क/,
      /talk\s*to\s*human/i,
      /call\s*back/i,
      /human/i,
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
    return { lang, topic: null, answer: UNKNOWN[lang] };
  }
  return { lang, topic, answer: answerFor(topic, lang) };
}

/** Never collect these — hard ban copy if user offers them. */
const SENSITIVE =
  /\b(password|otp|passphrase|card\s*number|cvv|seed|secret\s*words?|mnemonic|private\s*key|पासवर्ड|ओटीपी|पासफ्रेज)\b/i;

export function isSensitiveAsk(text: string): boolean {
  return SENSITIVE.test(text);
}

export function sensitiveRefuse(lang: ChatLang): string {
  if (lang === "hi") {
    return "मैं Pi Wallet passphrase, OTP या पासवर्ड नहीं माँगता। सिर्फ FAQ मदद। Request a Call Back इस्तेमाल करें।";
  }
  if (lang === "en") {
    return "I never ask for Pi Wallet passphrase, OTP, or password. FAQ help only — use Request a Call Back.";
  }
  return "मी Pi Wallet passphrase, OTP किंवा पासवर्ड कधीही विचारत नाही. फक्त FAQ मदत — Request a Call Back वापरा.";
}
