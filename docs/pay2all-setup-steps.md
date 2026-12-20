# Pay2All मोबाइल रिचार्ज — सेटअप स्टेप्स (Mainnet 02)

ही डॉक्युमेंट **Shubham Holidays** Mainnet 02 (`shubham-holidays.com` / Vercel `shubhamholidays-com-mainnet-02`) साठी आहे. Pay2All फक्त अॅडमिन **Approve & Recharge** नंतर कॉल होतो.

## 1) काय आधीपासून आहे

- कस्टमर फ्लो: Mobile Recharge → फॉर्म (मोबाइल, ऑपरेटर, अमाउंट, सर्कल) → **Proceed** → Pi पेमेंट स्क्रीन (**I Have Paid**) → ऑर्डर `PENDING`
- अॅडमिन: `/#/admin` → **Mobile Recharge** टॅब (जुने अलग पेज / नवीन serverless फंक्शन नाही)
- API: `api/recharge-orders` आणि `api/recharge-orders/complete` मध्येच fold केलेले
- टोकन नसेल तर जुना मॅन्युअल SUCCESSFUL / FAILED फ्लो चालू राहतो

## 2) Vercel Environment Variables (Production)

| Variable | कुठे | नोट |
| --- | --- | --- |
| `PAY2ALL_API_TOKEN` | Server only | Bearer टोकन. फ्रंटएंड / लॉगमध्ये कधीही प्रिंट करू नका. |
| `PAY2ALL_MODE` | Optional | `LIVE` (default) किंवा `UAT` |
| `PAY2ALL_BASE_URL` | Optional | Default `https://pay2all.in/api/v1` |

इतर अस्तित्वात असलेले (बदलू नका जोपर्यंत गरज नाही): `FLIGHT_TICKET_ADMIN_KEY`, `RECHARGE_NOTIFY_EMAIL`, `RESEND_API_KEY`, Pi पेमेंट सेटअप. From `Shubham Holidays <orders@shubham-holidays.com>` कोडमध्येच आहे; `RESEND_FROM` वापरला जात नाही.

## 3) Vercel मध्ये टोकन कसा लावायचा

1. Vercel → प्रोजेक्ट `shubhamholidays-com-mainnet-02` → **Settings** → **Environment Variables**
2. `PAY2ALL_API_TOKEN` जोडा → Environment: **Production**
3. मूल्य paste करा (चॅटमध्ये / PR मध्ये कधीही शेअर करू नका)
4. Deploy पुन्हा करा जेणेकरून serverless फंक्शन्सना नवीन env मिळेल
5. अॅडमिन हब → Mobile Recharge: “Pay2All: on (LIVE)” दिसेल

## 4) कस्टमर → अॅडमिन क्रम (महत्त्वाचे)

1. फॉर्म भरा → **Proceed** (Pay2All अजून **नाही**)
2. “Pay X Pi for Rs. … Recharge” → Pi wallet/merchant setup (अस्तित्वातले) → **I Have Paid** → स्टेटस स्टोअर **PENDING**
3. मेसेज: “Your payment is being verified. You will get recharge in 2-5 minutes.”
4. अॅडमिन Pi पेमेंट तपासून **Approve & Recharge** → **याच वेळी** Pay2All एकदा (`client_id = SH-RC-{orderNo}`, idempotent)
5. यश → `SUCCESSFUL` + receipt/emails · अपयश → `FAILED` + `refund_pending` फ्लॅग (ऑटो रिट्राय/दुसरी कटौती नाही)

## 5) Provider IDs (Pay2All prepaid)

- Airtel = 1, Jio = 2, Vi = 3, BSNL = 4

## 6) सुरक्षित शिपिंग

- `PAY2ALL_API_TOKEN` नसेल → कोड शिप होऊ शकतो; अॅडमिन मॅन्युअल complete वापरतो
- टोकन असल्यासच Approve वर API कॉल
- Token कधीही क्लायंट बंडलमध्ये नाही

## 7) टेस्ट (मॉक, खरी रिचार्ज नाही)

```bash
node scripts/test-pay2all-mock.mjs
```

UAT अंक नियम (मॉक): नंबरचा शेवटचा अंक `1` = fail, `2` = pending, इतर = success. Idempotent `client_id` पुन्हा POST केल्यावर तोच निकाल.

## 8) Docs संदर्भ

- API: https://pay2all.in/developers  
- Base: `https://pay2all.in/api/v1` · Header: `Authorization: Bearer <token>`
