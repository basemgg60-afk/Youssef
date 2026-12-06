# وصل

معرض عام واستوديو خاص. تنشر من الاستوديو باسم مستخدم وكلمة سر، والشغل يظهر في المعرض.

المشروع **مش Next.js**. هو TanStack Start، والبناء بيطلع جاهز لـ Vercel (Build Output API). لو اخترت Next.js في فيرسل النشر هيفشل.

## ما تحتاجه

- حساب GitHub
- حساب Vercel
- قاعدة Postgres. أسهل خيار مجاني: [Neon](https://neon.tech)

من غير `DATABASE_URL` الموقع على Vercel مش هيحفظ حسابات ولا مشاريع. المعاينة هنا بتستخدم قاعدة مؤقتة، وده مش مناسب للنشر.

## 1) قاعدة البيانات

1. في Neon اعمل مشروع جديد.
2. انسخ **Connection string** المباشر (المضيف من غير `-pooler`) وخلي فيه `sslmode=require`.
3. سيبه معاك للخطوة 3. متكتبوش داخل الكود.

## 2) ارفع الكود على GitHub

1. اعمل repository فاضي (من غير README).
2. على جهازك، من جوه مجلد المشروع:

```bash
git init
git add .
git commit -m "وصل"
git branch -M main
git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
git push -u origin main
```

مترفعش `node_modules`. ملف `.gitignore` مستبعدها.

## 3) اربطه بـ Vercel

1. Vercel → Add New → Project → اختار الريبو.
2. Framework Preset: **Other** (مش Next.js ومش Vite).
3. Build Command: `npm run build`
4. Install Command: `npm install --omit=dev --no-audit --no-fund`
5. سيب Output Directory **فاضي**. الناتج بيتكتب في `.vercel/output` واللوحة بتاخده لوحدها.
6. قبل Deploy، افتح Environment Variables وحط:

| الاسم | القيمة |
| --- | --- |
| `DATABASE_URL` | رابط Neon |
| `BETTER_AUTH_SECRET` | نص عشوائي طويل ثابت (٣٢ حرف أو أكتر) |
| `BETTER_AUTH_URL` | عنوان الموقع من غير `/` في الآخر، مثل `https://wasl.vercel.app` |
| `VITE_AUTH_ENABLED` | `true` |

فعّل المتغيرات على Production، وخليها متاحة وقت البناء. أول بناء بيشغّل جداول قاعدة البيانات.

7. Deploy.

لو العنوان النهائي طلع مختلف عن `BETTER_AUTH_URL`، عدّل المتغير لنفس العنوان بالظبط وأعد النشر. من غيره تسجيل الدخول يرجع «المتصفح رفض الطلب».

## الدخول

- المعرض عام.
- الاستوديو من صفحة الدخول: اسم مستخدم وكلمة سر (٨ أحرف على الأقل).
- أول حساب تعمله هو حسابك. تقدر تنشر HTML أو Python أو Godot.

لو غيّرت `BETTER_AUTH_SECRET` بعدين، الناس هتحتاج تدخل من جديد. البيانات نفسها بتفضل في Neon.
