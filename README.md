# BozorlikGo — Personal Shopper & On-Demand Grocery Platform

O‘zbekistondagi supermarketlar va mahalliy do‘konlardan (Korzinka, Makro, Havas va b.) shaxsiy xaridor-kuryer (Personal Shopper) orqali bozorlik qilish va yetkazib berish veb-platformasi.

## Arxitektura (Monorepo)

| Servis / Paket | Port | Texnologiya | Tavsif |
|---|---|---|---|
| `apps/api` | `4000` | NestJS, Prisma, PostgreSQL, Redis, Socket.io | REST API (`/api`), Swagger (`/api/docs`), WebSocket gateway |
| `apps/web` | `3000` | Next.js 15, Tailwind CSS, Leaflet, Socket.io | Mijoz Veb-sayti (`uz`/`ru`, xarita, katalog + erkin ro‘yxat, jonli kuzatuv va chat) |
| `apps/shopper` | `3001` | Next.js 15 PWA, Tailwind CSS, Socket.io | Shopper Mobil Veb-paneli (lenta, atomik qabul, yig‘ish, almashtirish, chek, PIN, daromad) |
| `apps/admin` | `3002` | Next.js 15, Tailwind CSS, Socket.io | Admin & Dispetcherlik Paneli (KPI, dispetcherlik, do‘konlar, katalog + CSV import, shopper verifikatsiyasi, tariflar) |
| `packages/shared` | — | TypeScript | Umumiy kontraktlar, DTO, Order State Machine, narx/masofa kalkulyatori va `createApiClient` |

## Tezkor ishga tushirish

```bash
# 1. PostgreSQL (5438) va Redis (6380) Docker konteynerlarini ko‘tarish
docker compose up -d

# 2. Bog‘liqliklarni o‘rnatish va shared paketni yig‘ish
pnpm install
pnpm --filter @bozorlik/shared build

# 3. Bazani sinxronlash va namuna ma’lumotlar bilan to‘ldirish
pnpm --filter @bozorlik/api prisma:generate
pnpm db:push
pnpm db:seed

# 4. Barcha servislarni parallel ishga tushirish
pnpm dev
```

*(Eslatma: loyiha `packageManager: "pnpm@10.9.0"` ga moslangan; `corepack enable` yoki `pnpm` v10 bilan `turbo` barqaror ishlaydi.)*

## Testlash va Tekshirish

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Demo Kirish Raqamlari (`dev` muhitda OTP kod ekranda ko‘rsatiladi)

| Rol | Telefon raqam | Ism / Izoh |
|---|---|---|
| **Admin** | `+998901110001` | Farrukh Admin (to‘liq huquq) |
| **Operator** | `+998901110002` | Dilnoza Operator (dispetcherlik) |
| **Shopper (Tasdiqlangan)** | `+998902220001` | Azizbek Shopper (`CAR`, online) |
| **Shopper (Tasdiqlangan)** | `+998902220002` | Sardor Shopper (`SCOOTER`, online) |
| **Shopper (Kutilmoqda)** | `+998902220003` | Jasur Kuryer (`PENDING` — admin tasdiqlashi uchun) |
| **Mijoz 1** | `+998903330001` | Malika Karimova |
| **Mijoz 2** | `+998903330002` | Javohir Toshmatov |

Hujjatlar: [docs/PRD.md](./docs/PRD.md)
