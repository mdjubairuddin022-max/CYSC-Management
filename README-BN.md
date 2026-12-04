# CYSC Management PWA — সেটআপ নির্দেশিকা

এটি একটি প্রাথমিক Android-friendly PWA। অনলাইনে ডেটা রাখতে Firebase Authentication ও Cloud Firestore ব্যবহার করা হয়েছে।

## ১) Firebase প্রজেক্ট তৈরি
1. https://console.firebase.google.com/ খুলে Google account দিয়ে প্রবেশ করুন।
2. **Add project** চাপুন। নাম দিন `cysc-management` (অথবা পছন্দমতো)।
3. প্রজেক্ট তৈরি হলে Project Overview থেকে Web app (</>) যোগ করুন।
4. Firebase যে `firebaseConfig` দেখাবে, সেটি কপি করুন।

## ২) Authentication চালু
1. Build → Authentication → Get started।
2. Sign-in method → Email/Password → Enable → Save।
3. Users ট্যাবে একজন অ্যাডমিন ইউজার তৈরি করুন (ইমেইল ও শক্তিশালী পাসওয়ার্ড)।
4. তৈরি হওয়া ইউজারের UID কপি করুন।

## ৩) Firestore চালু ও নিরাপত্তা
1. Build → Firestore Database → Create database।
2. Database তৈরি হলে Rules ট্যাবে `firestore.rules` ফাইলের নিয়ম বসান।
3. `PASTE_ADMIN_UID_HERE`-এর জায়গায় অ্যাডমিনের আসল UID বসিয়ে Publish করুন।
4. এই নিয়মে শুধু ওই UID-র লগইন করা অ্যাকাউন্ট ডেটা পড়তে/লিখতে পারবে। UID কাউকে প্রকাশ করবেন না।

## ৪) অ্যাপে Firebase config বসানো
`app.js` ফাইল খুলে `firebaseConfig`-এর ছয়টি placeholder Firebase Console-এর Web app config দিয়ে বদলান:
- apiKey
- authDomain
- projectId
- storageBucket
- messagingSenderId
- appId

Firebase web config সাধারণত ওয়েব অ্যাপে ব্যবহারের জন্য প্রকাশ্য identifier; আসল নিরাপত্তা Firestore Rules ও Authentication-এ।

## ৫) অনলাইনে প্রকাশ (ফ্রি শুরু)
PWA install ও Service Worker ঠিকভাবে কাজ করাতে HTTPS hosting দরকার। Firebase Hosting-এর Spark plan দিয়ে শুরু করা যায়:
1. কম্পিউটারে Node.js ও Firebase CLI ইনস্টল করুন।
2. `npm install -g firebase-tools`
3. এই ফোল্ডারে terminal খুলে `firebase login`
4. `firebase init hosting` চালিয়ে বর্তমান ফোল্ডারকে public directory নির্বাচন করুন; single-page app = No।
5. `firebase deploy` চালান।
6. পাওয়া `https://...web.app` ঠিকানাটি Android Chrome-এ খুলুন → ⋮ → **Add to Home screen** / **Install app**।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- এই সংস্করণটি প্রাথমিক MVP: সদস্য যোগ, চাঁদা এন্ট্রি, আয়/ব্যয় এন্ট্রি ও নোটিশ সংরক্ষণ করে।
- এখনো সদস্য সম্পাদনা/মুছে ফেলা, বকেয়া স্বয়ংক্রিয় হিসাব, Excel/PDF export, audit log, multi-admin roles এবং শক্তিশালী backup workflow যোগ করা হয়নি।
- প্রথমে পরীক্ষামূলক ডেটা দিয়ে পরীক্ষা করুন। বাস্তব আর্থিক তথ্য দেওয়ার আগে Rules, অ্যাডমিন UID এবং ব্যাকআপ যাচাই করুন।
- Firebase-এর বিনামূল্যের প্ল্যানে ব্যবহার ও স্টোরেজ সীমা আছে; সীমা পরিবর্তিত হতে পারে।
- অ্যাডমিন পাসওয়ার্ড কাউকে দেবেন না। হারিয়ে গেলে Firebase Authentication থেকে password reset করুন।
