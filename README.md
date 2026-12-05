# VISITCA NAMANGAN 365 — Frontend

> **"Turist ilovada emas, Namanganda vaqt o‘tkazsin."**
> Biz turistga faqat qayerga borishni ko‘rsatmaymiz. Uning sayohatini bir manzildan keyingisiga davom ettiramiz.

Namangan viloyati uchun turizm platformasining frontend qismi. Repoda ikkita alohida ilova bor:

| Ilova | Kim uchun | Demo | Lokal port |
|---|---|---|---|
| **Guest** — mehmon ilovasi (PWA) | Turistlar va festival mehmonlari | https://visitca-nam-guest.vercel.app | 3000 |
| **Admin** — boshqaruv paneli (Console) | Admin, moderator, tashkilotchi, hamkor, gid, hokimiyat | https://visitca-nam-admin.vercel.app | 5173 |

Backend (Express + PostgreSQL) alohida repoda. Ikkala ilova unga `/api/v1` orqali ulanadi.

---

## Loyiha maqsadi

Namanganga kelgan mehmon har ekranda bitta savolga javob oladi: **"Hozir nima qilaman va keyin qayerga boraman?"**

- **Festival markazda.** Gullar festivali kabi tadbirlar sayohatning boshlanish nuqtasi bo‘ladi. Festivaldan keyin mehmonga joylar, tajribalar va tabiat taklif qilinadi.
- **QR-first.** QR kod skanerlanganda kontent darhol ochiladi: ro‘yxatdan o‘tish, onboarding devori yoki "ilovani o‘rnating" oynasi yo‘q.
- **Haqiqat qatlami.** Narx, ish vaqti va sana har doim holat belgisi bilan chiqadi: *tasdiqlangan*, *taxminiy* yoki *noma’lum*. Soxta yoki demo ma’lumot ko‘rsatilmaydi.
- **Halol gamifikatsiya.** Questlar, muhrlar, pasport va ballar bor. Qoidalar ochiq, bosim qiladigan taymerlar yo‘q.
- **Hamma uchun.** Ilova o‘zbek, rus va ingliz tillarida. WCAG 2.2 AA talablariga mos, qorong‘i rejim bor, sekin internetda ham ishlaydi.

Mahsulot talablari: PRD v1/v2 va **Festival First TRD v2**.
Dizayn: [Figma — Visitca](https://www.figma.com/design/1BcHyNsBKrtQpjeDrntQJg/Visitca), sahifalar `00 Foundations`, `01 Guest`, `02 Console`.

---

## Imkoniyatlar

### Guest — mehmon ilovasi

Pastki menyu: **Asosiy · Xarita · Quest · Pasport · Profil**.

- **Asosiy (Bugun)** — bugungi festivallar, tavsiyalar, jonli alertlar, qidiruv.
- **Xarita** — avval to‘liq ekran xarita ochiladi, bir tap bilan ro‘yxatga o‘tiladi. Qidiruv, turlar bo‘yicha filtr va "yaqin atrofda" rejimi bor.
- **Festivallar:**
  - kalendar va dastur;
  - "Festivaldan keyin" tavsiyalari;
  - **festival xaritasi:**
    - zonalar olomon holati bo‘yicha rangda ko‘rinadi;
    - kirish/chiqish, sahna, ovqat, WC, tibbiyot va parking nuqtalari;
    - gavjum zona uchun muqobil zona taklif qilinadi;
  - **jonli yangilanish** SSE orqali keladi, aloqa uzilsa 30 soniyalik pollingga o‘tadi;
  - alert bannerlari;
  - parking holati;
  - dastur bandlari holati: *hozir*, *ko‘chirildi*, *bekor qilindi*;
  - **"Yordam / Muammo"** murojaati.
- **Joylar, tajribalar, tabiat** — batafsil sahifalar, saqlanganlar, hamkorga so‘rov yuborish.
- **Quest va QR** — kamera orqali skanerlash va check-in. Oflayn navbat bor: internet qaytganda yuboriladi.
- **Pasport** — muhrlar, ballar tarixi, mukofotlar, "Gullarim" (Flower Quest).
- **Reja** — sayohat rejasi va AI rejalashtiruvchi.
- **Profil:**
  - Google bilan kirish;
  - mening so‘rovlarim va murojaatlarim;
  - til, qiziqishlar, mavzu (theme).

### Admin — boshqaruv paneli

Menyu foydalanuvchi roliga qarab chiqadi. Rollar:

- `super_admin`, `moderator`, `regional_admin`, `organizer`;
- `partner`, `guide`;
- `gov_viewer` (hokimiyat kuzatuvchisi);
- `zone_operator`, `support_operator`.

- **Bosh sahifa va analitika** — ko‘rsatkichlar, hisobotlar, eksport.
- **Kontent muharriri** — joylar, festivallar (sessiyalari bilan), questlar, tajribalar va tabiat. Matnlar uz/ru/en tillarida.
- **Moderatsiya** — tasdiqlash navbati, rad etish shablonlari.
- **QR kodlar** — generatsiya va chop etish.
- **Hamkorlar:**
  - arizalar (ochiq ariza formasi bilan);
  - bonuslar va so‘rovlar;
  - hamkor KPI;
  - mehmon kodini qabul qilish (redeem).
- **Shikoyatlar**, **xodimlar va rollar**, **audit jurnali**, **tizim sozlamalari**.
- **Festival boshqaruvi** (TRD v2):
  - **Boshqaruv markazi** — zonalar holati, ochiq murojaatlar, QR skanerlar, alertlar, parking va "hozir/keyin" dasturi jonli ko‘rinadi;
  - **Zonalar va nuqtalar** — xaritada polygon chizish, POI qo‘shish;
  - **Alertlar** — rejalashtirish, tahrirlash, bekor qilish, mehmonda qanday ko‘rinishini oldindan ko‘rish;
  - **Murojaatlar:**
    - kanban va jadval ko‘rinishi, biriktirish, tarix;
    - shoshilinch murojaat uchun ovozli signal;
    - `gov_viewer` faqat sonlarni ko‘radi, shaxsiy ma’lumot (PII) ko‘rsatilmaydi;
  - **Parking** — CRUD va tezkor holat tugmalari.

---

## Texnologiyalar

| | Guest | Admin |
|---|---|---|
| Asos | React 19 (`.jsx`), Vite, React Router 7 | React 19 (`.jsx`), Vite, React Router 7 |
| Stil | Tailwind CSS + CSS-token’lar (Liquid Glass uslubi) | Tailwind CSS + CSS-token’lar |
| Ma’lumot | TanStack Query | TanStack Query, TanStack Table |
| Formalar | — | react-hook-form + zod |
| Xarita | Leaflet / OpenStreetMap (Yandex Maps 3 — kalit bo‘lsa) | Leaflet (polygon chizish) |
| Boshqa | PWA (Workbox), `qr-scanner`, `idb-keyval` (oflayn navbat), i18next | Recharts, i18next |
| Ikonkalar | Phosphor, tab bar ikonkalari — Figma’dan SVG | Phosphor |

TypeScript va npm workspaces ishlatilmagan: `guest/` va `admin/` mustaqil loyihalar.

```
frontend/
├── guest/                 # Mehmon PWA
│   ├── src/
│   │   ├── features/      # ekranlar: home, explore, festivals, quests, scan, passport, plan, profile…
│   │   ├── components/    # layout, kartalar, xarita, haqiqat qatlami, tab bar ikonkalari
│   │   ├── ui/            # UI-kit (Button, Chip, Sheet, Skeleton…)
│   │   ├── lib/           # api, auth, queries, festivalLive (SSE), offlineQueue
│   │   ├── i18n/          # uz / ru / en
│   │   └── config/        # env, feature flag’lar
│   └── vercel.json
└── admin/                 # Boshqaruv paneli
    ├── src/
    │   ├── features/      # content, moderation, qr, partners, staff, festivalOps…
    │   ├── components/    # Shell, nav, FestivalMap
    │   ├── ui/  lib/  i18n/  config/
    └── vercel.json
```

---

## Lokal ishga tushirish

Talab: Node.js 20+ va `http://127.0.0.1:4000` da ishlab turgan backend.

```bash
# Mehmon ilovasi → http://localhost:3000
cd guest && npm install && npm run dev

# Boshqaruv paneli → http://localhost:5173
cd admin && npm install && npm run dev
```

Vite `/api` so‘rovlarini backendga proxy qiladi. Boshqa manzil kerak bo‘lsa: `VITE_PROXY_TARGET=http://host:port npm run dev`.

Telefonda QR skanerlash uchun kamera HTTPS talab qiladi: `cd guest && npm run dev:https` → `https://<LAN-IP>:3000`.

Build: `npm run build` (natija `dist/` papkasida), tekshirish: `npm run preview`.

### Muhit o‘zgaruvchilari

`.env.example` dan nusxa oling. Frontendda **hech qanday sir saqlanmaydi**: faqat ochiq qiymatlar.

| O‘zgaruvchi | Ilova | Ma’nosi |
|---|---|---|
| `VITE_API_URL` | ikkalasi | API manzili, standart `/api/v1` |
| `VITE_GOOGLE_CLIENT_ID` | guest | Google OAuth Web client ID (ochiq). Bo‘sh bo‘lsa `GET /config` dan olinadi |
| `VITE_PUBLIC_WEB_URL` | admin | Guest ilova manzili (preview va havolalar uchun) |

Xarita sozlamalari (provider, ochiq kalit, markaz) backenddan `GET /config` orqali keladi.

---

## Deploy (Vercel)

Har bir ilova alohida Vercel loyihasi:

| Loyiha | Root Directory | Environment |
|---|---|---|
| `visitca-nam-guest` | `guest` | — |
| `visitca-nam-admin` | `admin` | `VITE_PUBLIC_WEB_URL=https://visitca-nam-guest.vercel.app` |

`vercel.json` vazifalari:

- `/api/*` so‘rovlarini Railway’dagi backendga proxy qiladi. Natijada CORS kerak emas va `VITE_API_URL=/api/v1` o‘zgarmaydi. SSE ham shu yo‘l bilan ishlaydi.
- Barcha yo‘llar `index.html` ga qaytariladi (SPA fallback).
- Hash’langan `assets/` uzoq muddat keshlanadi. Guest’da `sw.js` har safar qayta tekshiriladi.

Google bilan kirish ishlashi uchun guest domenini Google Cloud Console → OAuth client → **Authorized JavaScript origins** ro‘yxatiga qo‘shing.

---

## Ish qoidalari

- **Soxta ma’lumot yo‘q.** Backendda endpoint hali bo‘lmasa, funksiya feature flag bilan yashiriladi (`src/config/features.js`). Bo‘sh holatlar halol yoziladi: masalan, "Zonalar hali belgilanmagan".
- **Haqiqat qatlami.** Taxminiy sana yoki narx doim belgilanadi. "Kuzatilmaydi" degani "0" degani emas.
- **Xavfsizlik.**
  - Frontendda sir saqlanmaydi. Token va kalitlar kodga yozilmaydi, `.env*` fayllar commit qilinmaydi.
  - `gov_viewer` roli shaxsiy ma’lumotni ko‘rmaydi.
- **Uch til.** Har bir matn uz/ru/en lokallarida bor.
- **Holatlar.** Har ekranda yuklanish, bo‘sh, xato va oflayn holatlari bor.

---

## Commitlar tarixi — nima qilingan

### 1. Boshlanish
| Commit | Nima |
|---|---|
| `d4e2fbf` | Repo yaratildi |
| `3b069e7` | Umumiy `.gitignore` (`node_modules`, `dist`, `.env*`) |

### 2. Admin — boshqaruv paneli
| Commit | Nima |
|---|---|
| `6d009bb` | Vite + React + Tailwind loyiha |
| `c8588ac` | UI-kit, i18n (uz/ru/en), asosiy kutubxonalar (api, auth, format) |
| `0777138` | Konsol qobig‘i, rolga mos sidebar va marshrutlar |
| `ddee0e5` | Login, profil, tizim sahifalari |
| `cfdc700` | Bosh dashboard, analitika va hisobotlar |
| `0e88ff3` | Kontent muharriri: joylar, festivallar, questlar, tajribalar, tabiat |
| `7f03bca` | Moderatsiya navbati va rad etish shablonlari |
| `dd42534` | QR kodlar |
| `fe4f913` | Hamkorlik arizalari: ochiq ariza formasi va ko‘rib chiqish |
| `6e19df2` | Hamkorlar, bonuslar (mukofotlar), so‘rovlar |
| `314623e` | Shikoyatlar (feedback tiketlar) |
| `d720849` | Xodimlar, audit jurnali, tizim sozlamalari |

### 3. Guest — mehmon ilovasi
| Commit | Nima |
|---|---|
| `ba4cbdf` | Vite + React PWA |
| `d51eeac` | UI-kit, i18n (uz/ru/en), asosiy kutubxonalar |
| `d81b5d4` | Layout, kartalar, haqiqat qatlami, umumiy sheet’lar |
| `0d4f1f5` | Onboarding va "Bugun" (bosh sahifa) |
| `8ca1f06` | Festivallar, dastur, "festivaldan keyin" tavsiyalari |
| `558eaaa` | Joy, tajriba va tabiat sahifalari, saqlanganlar, so‘rovlar |
| `f73cdfd` | Kashf qilish: qidiruv, filtrlar, to‘liq ekran xarita |
| `66a07db` | Questlar, QR skaner va check-in |
| `b5d9fe8` | Pasport: muhrlar, ballar tarixi, mukofotlar |
| `236119f` | Sayohat rejasi va AI rejalashtiruvchi |
| `a09eec3` | Profil, saqlanganlar, mening so‘rovlarim |

### 4. Festival First (TRD v2)
| Commit | Nima |
|---|---|
| `be61561` | Guest: festival xaritasi va zonalar, jonli SSE, alertlar, parking, dastur holati, murojaat yuborish, "Gullarim" |
| `415d97a` | Guest: yangi tab bar (Asosiy · Xarita · Quest · Pasport · Profil), ikonkalar Figma’dan SVG, xarita birinchi ochiladi |
| `93ea29f` | Admin: boshqaruv markazi, zonalar/POI muharriri, alertlar, murojaatlar, parking, sessiya holati, yangi operator rollari, hamkor KPI va redeem |

### 5. Deploy
| Commit | Nima |
|---|---|
| `6c91c75` | Vercel konfiguratsiyasi: API proxy, SPA fallback, keshlash |
| `c665e7e` | Xarita tabini sayqallash: OSM attribution ko‘rinadigan joyga, ortiqcha profil tugmasi olib tashlandi |

---

## Ma’lum cheklovlar

- **Yandex Maps** kaliti hozir 403 qaytaradi, shuning uchun ilova avtomatik OpenStreetMap’ga o‘tadi.
- **Festival zonalari** hali kiritilmagan. Ular admin → *Zonalar va nuqtalar* sahifasida qo‘shiladi, shundan keyin mehmon xaritasida ko‘rinadi.
- **Backenddagi kamchiliklar:**
  - festival saqlanganda sessiyalar qayta yaratiladi, `postponed` holati yo‘q;
  - gul (collectible) belgisi ochiq API’da yo‘q.

  Frontend bularni hisobga olgan: sessiyalar faqat o‘zgarganda yuboriladi, gullar quest checkpoint’laridan hisoblanadi.
