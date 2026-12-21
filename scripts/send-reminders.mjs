// يرسل تذكير «كلمة اليوم» لكل مشترك ما لعب اليوم. بيشتغل من GitHub Actions.
import admin from "firebase-admin";
import webpush from "web-push";

const SITE = "https://muathkefayah.github.io/Khammen/";
const VAPID_PUBLIC = process.env.VAPID_PUBLIC;
const MSG = {
  ar: ["خمّن الكلمة 🔥", "كلمة اليوم بتستناك! لا تخلّي سلسلتك تنكسر."],
  en: ["Guess the Word 🔥", "Today's word is waiting! Keep your streak alive."],
  tr: ["Kelimeyi Tahmin Et 🔥", "Günün kelimesi seni bekliyor! Serini bozma."],
  es: ["Adivina la palabra 🔥", "¡La palabra de hoy te espera! No pierdas tu racha."],
};

// رقم اليوم بتوقيت فلسطين (نفس صيغة اللعبة: تاريخ محلي كـ UTC)
const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hebron" }).format(new Date()).split("-").map(Number);
const today = Math.floor(Date.UTC(y, m - 1, d) / 864e5);

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();
webpush.setVapidDetails(SITE, VAPID_PUBLIC, process.env.VAPID_PRIVATE);

const snap = await db.collection("push").get();
let sent = 0, skipped = 0, removed = 0, failed = 0;
for (const doc of snap.docs) {
  const { sub, lang } = doc.data();
  try {
    const p = await db.collection("players").doc(doc.id).get();
    if (p.exists && (p.data().lastDay ?? 0) >= today) { skipped++; continue; }
    const [title, body] = MSG[lang] ?? MSG.ar;
    await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ title, body, url: SITE }), { TTL: 6 * 3600 });
    sent++;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { await doc.ref.delete(); removed++; }
    else { failed++; console.error(doc.id, e.statusCode || e.message); }
  }
}
console.log(JSON.stringify({ total: snap.size, sent, skipped, removed, failed }));
