# موقع GRoup #nox 404

## التشغيل
1. ادخل discord.com/developers/applications واضغط New Application.
2. من OAuth2 انسخ Client ID و Client Secret، وأضف في Redirects: `http://localhost:3000/callback`
3. من Bot انسخ التوكن (Reset Token)، ثم من OAuth2 > URL Generator اختر `bot` وافتح الرابط وأضف البوت لسيرفرك (ما يحتاج صلاحيات).
4. في ديسكورد فعّل Developer Mode (الإعدادات > Advanced)، ثم كليك يمين على السيرفر > Copy Server ID، وعلى اسمك > Copy User ID.
5. انسخ `.env.example` وسمه `.env` وعبّه. `OWNER_ID` هو آيديك أنت، و`SESSION_SECRET` أي نص عشوائي طويل.
6. ثبّت Node.js 22 أو أحدث، ثم: `npm install` وبعدها `npm start`
7. افتح http://localhost:3000

## النشر
- تحتاج استضافة تشغّل Node وتحفظ الملفات (VPS أو استضافة فيها قرص دائم). GitHub Pages ما ينفع.
- غيّر `BASE_URL` لرابط موقعك (https) وأضف `رابطك/callback` في Redirects.
- لو الاستضافة تعطيك Volume، حط مساره في `DATA_DIR`.

## الحماية
- الإضافة والحذف لصاحب `OWNER_ID` بس.
- تعديل ملفات الموقع لمن عنده دخول الاستضافة: لا تعطيه أحد، وفعّل التحقق بخطوتين.
- لا ترسل ملف `.env` لأي أحد.
- `ROLE_ID` (اختياري): ما يدخل إلا من عنده هالرتبة.
