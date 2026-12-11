# Personal Shopper / Bozorlik Platformasi — MVP PRD (Texnik topshiriq)

| Maydon | Qiymat |
|---|---|
| Mahsulot nomi | **BozorlikGo** *(ishchi nom — `[TASDIQLANSIN]`)* |
| Hujjat versiyasi | 1.0 (MVP Qoralama — Tasdiqlash uchun) |
| Sana | 2026-12-03 |
| Platforma turi | Web-first (Responsive Web Apps + PWA) |
| Maqsadli bozor | O‘zbekiston (boshlanishida Toshkent / tanlangan hududlar — `[TASDIQLANSIN]`) |

> **Eslatma:** Biznes qoidalariga oid gipoteza va tanlovlar `[TASDIQLANSIN]` belgisi bilan ajratilgan. Kod yozishni boshlashdan oldin ushbu nuqtalarni kelishib olamiz.

---

## 1. Mahsulot mohiyati va muammo

### 1.1 Muammo
- Ko‘pchilikda bozorlik qilishga (Korzinka, supermarketlar, mahalliy do‘konlar yoki bozorga borishga) vaqt yetishmaydi.
- Oddiy do‘konlarning o‘z yetkazib berish xizmatida har doim ham kerakli aniq do‘kon/filial, mahalliy do‘konlar yoki "erkin ro‘yxat" (masalan, *"2 kg yaxshi qizil olma, qattiqroq bo‘lsin"*) imkoniyati bo‘lmaydi.

### 1.2 Yechim (Qiymat taklifi)
Mijoz veb-sayt orqali kerakli do‘konni (masalan, Korzinka, Makro, Havas yoki yaqin atrofdagi do‘kon) va mahsulotlarni tanlaydi yoki ro‘yxat tuzadi. Platformadagi maxsus **Xaridor-kuryer (Shopper)** o‘sha do‘konga borib, mahsulotlarni birma-bir saralab xarid qiladi, chekni tasdiqlaydi va mijozning manziliga yetkazib beradi.

---

## 2. Tizim panellari va foydalanuvchi rollari

MVP bosqichida hammasi **veb-brauzer** orqali ishlaydi (alohida iOS/Android native ilova keyingi bosqichda):

| # | Panel | Kim foydalanadi | Format | Asosiy vazifasi |
|---|---|---|---|---|
| 1 | **Mijoz Veb-sayti** (`apps/web`) | Buyurtmachi (Customer) | Desktop + Mobile Responsive Web | Do‘kon tanlash, savat/ro‘yxat tuzish, buyurtma berish, real-time kuzatuv va chat |
| 2 | **Shopper Veb-paneli** (`apps/shopper`) | Xaridor-kuryer (Shopper) | Mobile-first PWA Web | Buyurtmalarni qabul qilish, do‘konda yig‘ish (checklist), almashtirish taklifi, chek yuklash, yetkazish va daromad |
| 3 | **Admin va Dispetcherlik Paneli** (`apps/admin`) | Super Admin, Operator/Dispetcher | Desktop Web | Buyurtmalarni real-time boshqarish, katalog/do‘konlar, shopper verifikatsiyasi, moliya va nizolar |
| 4 | **Hamkor Do‘kon Paneli** *(Phase 2)* | Do‘kon menejeri | Desktop Web | MVP da **shart emas** (shopper oddiy xaridor sifatida oladi). Rasmiy hamkorlik boshlanganda qo‘shiladi |

### Rollar (RBAC)
1. `CUSTOMER` — ro‘yxatdan o‘tgan mijoz (mehmon sifatida katalogni ko‘ra oladi, buyurtma berishda telefon raqam tasdiqlaydi).
2. `SHOPPER` — hujjatlari admin tomonidan tasdiqlangan xaridor-kuryer.
3. `OPERATOR` (Admin panel ichida) — jonli buyurtmalarni kuzatuvchi, shopperlarga qo‘lda buyurtma biriktiruvchi, mijoz/shopper muammolarini hal qiluvchi dispetcher.
4. `ADMIN` — to‘liq huquqli boshqaruvchi (katalog, tariflar, moliya, xodimlar).

---

## 3. MVP qamrovi (Nima kiradi / Nima kirmaydi)

### 3.1 MVP ichida (Majburiy)
- Telefon raqam + OTP kod orqali kirish (MVP dev bosqichida test OTP / Telegram gateway, prodakshenda SMS).
- Do‘konlar va filiallar katalogi (Korzinka va boshqa qo‘shilgan do‘konlar).
- **2 xil xarid usuli (Gibrid model):**
  1. **Katalogdan tanlash** (qidiruv, kategoriya, rasm, taxminiy narx, o‘lchov birligi).
  2. **Erkin matnli ro‘yxat (Custom Item)** — katalogda yo‘q mahsulotni nomi, miqdori va izohi bilan qo‘shish.
- Har bir mahsulot uchun almashtirish qoidasi (`Qo‘ng‘iroq/chatda so‘ra`, `O‘xshashini ol`, `Olib tashla`).
- Manzil va yetkazish vaqtini tanlash (Xarita pin + matnli manzil, "Hozir tezda" yoki vaqt oralig‘i).
- Shopper PWA da buyurtmani qabul qilish (birinchi bosgan oladi — atomik lock), yig‘ish checklisti, real narx/og‘irlikni kiritish, almashtirish so‘rovi yuborish, kassa chekini rasmga olib yuklash.
- Mijoz va Shopper o‘rtasida **real-time chat** va status yangilanishlari (WebSocket).
- Yetkazib berishni **4 xonali PIN-kod** bilan tasdiqlash.
- To‘lov modeli (MVP): **Topshirishda naqd yoki P2P/terminal** + chek bo‘yicha yakuniy hisob-kitob *(onlayn karta/Payme/Click — `[TASDIQLANSIN]`)*.
- Admin panel: Do‘konlar, Katalog (+ Excel/CSV import), Shopperlarni tasdiqlash, Jonli dispetcherlik, Tarif sozlamalari, Asosiy statistika.

### 3.2 MVP dan tashqarida (Phase 2+)
- Korzinka/do‘konlarning rasmiy ERP/POS API si bilan to‘g‘ridan-to‘g‘ri qoldiq sinxronizatsiyasi.
- Native iOS / Android ilovalar.
- Payme/Click orqali oldindan mablag‘ni muzlatish (Pre-auth / Hold) va avtomatik yechish.
- Shtrix-kod skaneri (kamera orqali mahsulot tekshirish).
- Shaxsiy obuna (tekin yetkazib berish) va murakkab bonus/referral tizimi.

---

## 4. Asosiy biznes oqimlari va Edge Case-lar

### 4.1 Buyurtma hayotiy sikli (Order State Machine)

```text
CREATED ──► SEARCHING_SHOPPER ──► ASSIGNED ──► AT_STORE ──► PICKING ──► CHECKOUT_CONFIRMED ──► ON_THE_WAY ──► DELIVERED
   │               │                  │           │           │
   └───────────────┴──────────────────┴───────────┴───────────┴──► CANCELLED
                                                                         │
                                                           (Delivered dan keyin muammo bo‘lsa)
                                                                         ▼
                                                                      DISPUTED
```

- **CREATED / SEARCHING_SHOPPER:** Mijoz buyurtma beradi. Tizim hududdagi online shopperlarga xabar yuboradi. Agar 5–10 daqiqada hech kim olmasa, Admin/Dispetcher panelida "Kutilmoqda (Alert)" bo‘lib qizaradi.
- **ASSIGNED:** Birinchi qabul qilgan shopperga biriktiriladi (boshqalardan yopiladi).
- **AT_STORE → PICKING:** Shopper do‘konga yetib keladi va mahsulotlarni terishni boshlaydi.
- **CHECKOUT_CONFIRMED:** Hamma mahsulotlar yig‘ilgach, shopper kassadan o‘tadi, **chek rasmini yuklaydi** va haqiqiy chek summasini kiritadi.
- **ON_THE_WAY → DELIVERED:** Mijoz manziliga yetib borib, 4 xonali PIN-kodni kiritish (yoki to‘lovni tasdiqlash) orqali buyurtmani yopadi.

### 4.2 Mahsulot darajasidagi holatlar (Item-Level Picking)
Har bir savatchadagi mahsulot (`OrderItem`) alohida holatga ega bo‘ladi:
- `PENDING` — hali olinmagan.
- `FOUND` — topildi (shopper haqiqiy og‘irlik/son va narxni tasdiqlaydi).
- `SUBSTITUTION_PROPOSED` — do‘konda yo‘q; shopper muqobil mahsulot (nomi, narxi, rasmi) taklif qildi.
- `SUBSTITUTED` — mijoz almashtirishni tasdiqladi.
- `NOT_FOUND` — topilmadi va olib tashlandi (narxi yakuniy summadan ayriladi).

### 4.3 Muhim murakkab holatlar (Edge Cases)
1. **Tarozili mahsulotlar (Meva, sabzavot, go‘sht) va narx farqi:**
   - Savatchada mijoz **taxminiy summa** (`estimatedItemsTotal`) ko‘radi.
   - Do‘konda shopper haqiqiy vazn va chek narxini kiritadi (`actualItemsTotal`).
   - **Xavfsizlik chegarasi:** Agar yakuniy tovar summasi taxminiy summadan **+15% dan ortiq** (yoki `custom` chegaradan yuqori — `[TASDIQLANSIN]`) oshsa, shopper kassa oldidan mijozdan chat/tugma orqali tasdiq olishi talab etiladi.
2. **Almashtirishda mijoz javob bermasa:**
   - Shopper taklif yuborgandan keyin taymer (masalan, **5 daqiqa** — `[TASDIQLANSIN]`) ishlaydi.
   - Javob kelmasa, mijoz oldindan tanlagan qoida (`eng yaqinini ol` yoki `olib tashla`) avtomatik qo‘llanadi, shunda shopper kassada qolib ketmaydi.
3. **Shopper kassada qanday to‘laydi? (`[TASDIQLANSIN]`):**
   - **Tavsiya etilgan MVP modeli:** Shopper do‘konda o‘z mablag‘i (yoki kompaniya tomonidan ajratilgan aylanma karta) bilan to‘laydi, chekni tizimga yuklaydi. Mijozga yetkazganda mijoz `Haqiqiy chek summasi + Xizmat haqi + Yetkazish haqi`ni to‘laydi. Platforma har bir buyurtmadan o‘z komissiyasini Shopperning ichki balansidan (yoki haftalik hisob-kitobda) ushlab qoladi.
4. **Bir vaqtda ikkita shopper buyurtmani bosishi (Concurrency):**
   - Backendda PostgreSQL tranzaksiyasi + Redis lock ishlatiladi: faqat bitta shopper `ASSIGNED` qila oladi, qolganlarga *"Buyurtma allaqachon olingan"* xabari chiqadi.

---

## 5. Har bir panel uchun batafsil funksional talablar

### 5.1 Mijoz Veb-sayti (`apps/web`)
- **Bosh sahifa va Do‘kon tanlash:** Foydalanuvchi manzilini kiritadi/xaritadan belgilaydi → yaqin do‘konlar (Korzinka, Makro, Havas va b.) ro‘yxati chiqadi.
- **Katalog va Qidiruv:** Kategoriyalar daraxti, tezkor qidiruv, vazn/dona tanlash, sevimli mahsulotlar.
- **"Ro‘yxat qo‘shish" (Free-text list):** Katalogda topilmagan narsalar uchun qo‘lda nom, miqdor va izoh kiritish bloki.
- **Savatcha va Checkout:**
  - Taxminiy mahsulotlar summasi + xizmat haqi + yetkazib berish narxi shaffof ko‘rsatiladi.
  - Har bir mahsulot uchun almashtirish afzalligi tanlanadi.
  - Yetkazish vaqti (Tezkor / Jadval), manzil tafsilotlari (uy, pod’ezd, qavat, domofon, izoh).
- **Jonli Buyurtma Sahifasi (Order Tracking):**
  - Bosqichma-bosqich progress bar (`Topshirilmoqda...`).
  - Shopper ismi, reytingi, telefoni.
  - Yig‘ilayotgan mahsulotlar ro‘yxati real-time yangilanadi; almashtirish taklifiga `Ha` / `Yo‘q` tugmalari.
  - Shopper bilan ichki chat (matn + rasm).
  - Do‘kon cheki rasmi va yakuniy to‘lanadigan summa.
  - 4 xonali topshirish PIN-kodi va buyurtma yakunlangach baholash.

### 5.2 Shopper Veb-paneli (`apps/shopper` — PWA)
- **Ro‘yxatdan o‘tish va Verifikatsiya:** Telefon, F.I.Sh., pasport/ID rasmi, selfi, transport turi (piyoda, velosiped, skuter, mashina) yuklash → Admin tasdiqlaguncha `PENDING` holati.
- **Smena boshqaruvi:** `Online / Offline` tugmasi, faol hudud.
- **Buyurtmalar lentasi:** Yangi buyurtmalar kartasi (Do‘kon manzili, yetkazish manzili, taxminiy masofa, mahsulot soni, Shopper oladigan haq).
- **Yig‘ish interfeysi (Picking UI):**
  - Barcha itemlar (katalog + erkin ro‘yxat) bitta toza ro‘yxatda.
  - Har bir itemda 3 ta tez harakat: **Topildi** (haqiqiy miqdor/narx kiritish), **Almashtirish** (yangi nom, narx, rasm bilan mijozga so‘rov), **Topilmadi**.
  - Mijoz bilan tezkor chat.
- **Kassa bosqichi:** Kassa chekini kameradan/fayldan yuklash va chekdagi jami summani kiritish.
- **Yetkazish bosqichi:** Mijoz manzili, Google/Yandex Maps ga "Yo‘nalishni ochish" tugmasi, mijozga qo‘ng‘iroq, **PIN-kodni kiritib yakunlash**.
- **Moliya kabineti:** Bajarilgan buyurtmalar tarixi, sof daromad, platformaga to‘lanadigan/olinadigan balans.

### 5.3 Admin va Dispetcherlik Paneli (`apps/admin`)
- **Real-time Dashboard:** Kunlik buyurtmalar, faol shopperlar soni, kechikayotgan buyurtmalar ogohlantirishi, GMV va komissiya grafigi.
- **Live Dispatch (Jonli dispetcherlik):**
  - Statuslar bo‘yicha filtrlangan buyurtmalar jadvali.
  - Bitta buyurtma ichiga kirib: barcha itemlarni, chat yozishmalarini, yuklangan chekni, haqiqiy/taxminiy narx farqini ko‘rish.
  - Shopper biriktirish (`Assign` / `Reassign`), buyurtmani bekor qilish yoki nizo (`Dispute`) yechish.
- **Do‘konlar va Zonalar:** Do‘kon tarmoqlari (Korzinka va b.), filiallar (koordinata, ish vaqti), yetkazish narxi zonalari.
- **Katalog boshqaruvi:** Mahsulot qo‘shish/tahrirlash, do‘konga bog‘lash va narx belgilash, **CSV/Excel ommaviy import** (tez to‘ldirish uchun).
- **Shopperlar nazorati:** Yangi arizalarni ko‘rish (hujjatlarni tekshirib `Approve / Reject` qilish), shopper balansini ko‘rish/tuzatish, bloklash.
- **Tarif va Komissiya sozlamalari:** Minimal yetkazish narxi, km boshiga tarif, platforma xizmat haqi (%), shopper ulushi (%).

---

## 6. Tavsiya etilgan Texnologik Stek

Tanlov tezlik, barqarorlik, real-time ishlash va barcha 3 ta veb-panel o‘rtasida kod/tiplarni ulashish (code sharing) mezonlariga asoslangan:

### 6.1 Monorepo tuzilishi (`pnpm` workspaces + `Turborepo`)
```text
bozorlik-platform/
├── apps/
│   ├── web/         # Mijoz Web App (Next.js App Router)
│   ├── shopper/     # Shopper PWA Web Panel (Next.js App Router)
│   ├── admin/       # Admin & Dispetcher Panel (Next.js App Router)
│   └── api/         # Backend API & WebSocket (NestJS)
├── packages/
│   ├── shared/      # Umumiy TypeScript tiplar, DTO, enumlar, narx hisoblash logikasi
│   └── ui/          # Umumiy Tailwind + shadcn/ui baza komponentlari (ixtiyoriy)
└── docker-compose.yml
```

### 6.2 Texnologiyalar jadvali
| Qatlam | Texnologiya | Nega aynan shu? |
|---|---|---|
| **Frontend (3 ta panel)** | **Next.js (App Router) + React + TypeScript** | Katalog SEO si, tezkor SSR/CSR, 3 ta ilovada bir xil tajriba va umumiy komponentlar |
| **UI & Styling** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Juda tez va zamonaviy UI yig‘ish, mobil va desktopda chiroyli ko‘rinish |
| **State & Server Data** | **TanStack Query + Zustand** | Keshlash, optimist yangilanish, savatcha holatini boshqarish |
| **Backend API** | **NestJS (TypeScript)** | Qat’iy modulli arxitektura, Swagger hujjat, Guard/RBAC, WebSocket tayyor |
| **Real-time** | **Socket.io (NestJS Gateway)** | Buyurtma statuslari, almashtirish tasdiqlari va chat uchun bir soniyalik yangilanish |
| **Ma'lumotlar bazasi** | **PostgreSQL + Prisma ORM** | Moliyaviy va buyurtma ma’lumotlarida ACID tranzaksiyalar va kuchli tip xavfsizligi |
| **Kesh, Lock va Navbatlar** | **Redis + BullMQ** | Bir buyurtmani 2 ta shopper olmasligi (lock), taymerlar (5 daqiqalik almashtirish/dispatch timeout) |
| **Fayl saqlash (Rasmlar/Cheklar)** | **S3-compatible (MinIO lokal / Cloudflare R2 prod)** | Mahsulot rasmlari, kassa cheklari va shopper hujjatlari |
| **Xarita va Geolokatsiya** | **Yandex Maps API** *(yoki Leaflet + OpenStreetMap)* | Toshkent/O‘zbekiston manzillari va uy raqamlarini eng aniq topadi |
| **Bildirishnomalar** | **Web Push / Telegram Bot + SMS (Eskiz.uz)** | Shopperga yangi buyurtma va mijozga almashtirish haqida darhol xabar berish |

---

## 7. Ma'lumotlar bazasi modeli (Asosiy jadvallar)

- **`User`**: `id`, `phone`, `fullName`, `role` (`CUSTOMER`, `SHOPPER`, `OPERATOR`, `ADMIN`), `isActive`, `createdAt`
- **`ShopperProfile`**: `userId`, `status` (`PENDING`, `APPROVED`, `SUSPENDED`), `isOnline`, `vehicleType`, `idDocumentUrl`, `selfieUrl`, `ratingAvg`, `balance`
- **`Address`**: `id`, `userId`, `label`, `addressText`, `lat`, `lng`, `entrance`, `floor`, `apartment`, `comment`
- **`StoreChain` & `StoreBranch`**: do‘kon tarmog‘i (Korzinka, Makro...) va filiallar (`lat`, `lng`, `workingHours`, `isActive`)
- **`Category` & `Product`**: `id`, `categoryId`, `nameUz`, `nameRu`, `unit` (`PIECE`, `KG`, `LITER`), `imageUrl`, `isActive`
- **`StoreProduct`**: `storeBranchId` (yoki `storeChainId`), `productId`, `estimatedPrice`, `inStock`
- **`Order`**: `id`, `orderNumber`, `customerId`, `shopperId`, `storeBranchId`, `status`, `substitutionPolicy`, `estimatedItemsTotal`, `actualItemsTotal`, `serviceFee`, `deliveryFee`, `finalTotal`, `paymentMethod`, `paymentStatus`, `deliveryPin`, `receiptImageUrl`, `scheduledSlot`, `addressSnapshotJson`
- **`OrderItem`**: `id`, `orderId`, `productId` (nullable — custom item uchun), `customName`, `requestedQty`, `unit`, `estimatedUnitPrice`, `actualQty`, `actualUnitPrice`, `itemStatus`, `replacementName`, `replacementPrice`, `replacementImageUrl`, `note`
- **`OrderMessage` (Chat)**: `id`, `orderId`, `senderId`, `message`, `imageUrl`, `createdAt`
- **`LedgerTransaction` (Moliya jurnali)**: `id`, `orderId`, `shopperId`, `type` (`COMMISSION_DEBIT`, `EARNING_CREDIT`, `PAYOUT`, `ADJUSTMENT`), `amount`, `createdAt`
- **`PricingConfig`**: baza yetkazib berish narxi, km tarif, xizmat haqi %, narx oshish limiti %.

---

## 8. Nofunksional talablar va xavfsizlik

1. **Mobil moslashuv (Mobile-first):** Mijozlarning ~80% va shopperlarning ~99% telefon brauzeridan kiradi; Shopper paneli bir qo‘lda ishlatishga qulay katta tugmalar bilan loyihalanadi.
2. **Xavfsizlik:**
   - JWT (Access + Refresh token, `HttpOnly` cookie yoki xavfsiz header) + rolga asoslangan qat’iy Guardlar (`@Roles(...)`).
   - Shopper hujjatlari (pasport/selfi) va cheklar **ochiq public URL bo‘lmaydi** — faqat autentifikatsiyadan o‘tgan Admin/egasi signed URL orqali ko‘radi.
   - Barcha narx va summa hisoblari **faqat backendda** hisoblanadi (frontenddan kelgan narxga ishonilmaydi).
3. **Tezkorlik:** Katalog qidiruvi < 300ms; buyurtma statuslari WebSocket orqali < 1 soniyada yangilanadi.

---

## 9. MVP ishlab chiqish rejasi (Bosqichlar)

1. **1-bosqich — Poydevor va Baza (Foundation):**
   - `pnpm` monorepo, Docker (PostgreSQL + Redis + MinIO), Prisma schema + seed (namuna Korzinka filiallari va 50–100 ta mahsulot).
   - Auth (OTP login + RBAC) va foydalanuvchi/shopper profillari.
2. **2-bosqich — Katalog, Do‘konlar va Admin Panel:**
   - Do‘kon/filial CRUD, Katalog CRUD + CSV import, Shopper verifikatsiya paneli, Tarif sozlamalari.
3. **3-bosqich — Mijoz Web App:**
   - Do‘kon tanlash, katalog + erkin ro‘yxat savatchasi, xarita manzili va checkout.
4. **4-bosqich — Shopper PWA va Real-time Yig‘ish:**
   - Online/Offline, Buyurtmalar lentasi + atomik qabul qilish, In-store picking checklist, almashtirish so‘rovi, chek yuklash, PIN bilan topshirish.
5. **5-bosqich — Live Chat, Dispetcherlik va Test:**
   - Socket.io real-time chat va tracking, Admin Live Dispatch, E2E ssenariylar testi (Buyurtma berish → Almashtirish → Chek → PIN topshirish → Moliyaviy yozuv).

---

## 10. Ochiq savollar — `[TASDIQLANSIN]`

MVP kodlashni boshlashdan oldin quyidagi 5 ta qarorni tasdiqlab bering:
1. **Mahsulot nomi va tillar:** Platforma nomi nima bo‘lsin? Interface faqat **O‘zbek tili**dami yoki **O‘zbek + Rus** tillarida bo‘ladimi?
2. **Kassadagi to‘lov modeli:** MVP da *“Shopper do‘konda to‘laydi, mijozdan naqd/karta orqali yakuniy chek bo‘yicha oladi”* modeli ma’qulmi yoki boshidanoq Payme/Click ulash kerakmi?
3. **Narx oshish limiti va komissiya:** Yetkazib berish narxi qanday hisoblanadi (masalan, qat’iy 15 000 so‘m yoki km ga qarab) va platforma komissiyasi necha %?
4. **Xarita provayderi:** **Yandex Maps** (O‘zbekistonda juda aniq, lekin API key/tarif talab qiladi) yoki **OpenStreetMap / Leaflet** (100% bepul, MVP uchun tez)?
5. **Loyiha papkasi:** Kodni `/home/farrukh/Projects/Work/` ichida qaysi nomdagi yangi papkada yaratamiz?
