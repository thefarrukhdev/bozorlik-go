import {
  LedgerEntryType,
  Locale,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  ProductUnit,
  ShopperVerificationStatus,
  SubstitutionPolicy,
  UserRole,
  VehicleType,
} from '@prisma/client';
import {
  calculateDistanceKm,
  calculateOrderTotals,
  calculatePriceVariancePercent,
  DEFAULT_PRICING_POLICY,
} from '@bozorlik/shared';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding BozorlikGo database...');

  // 1. Pricing Config
  const pricing = await prisma.pricingConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      baseDeliveryFee: DEFAULT_PRICING_POLICY.baseDeliveryFee,
      perKmFee: DEFAULT_PRICING_POLICY.perKmFee,
      freeDeliveryThreshold: DEFAULT_PRICING_POLICY.freeDeliveryThreshold,
      serviceFeePercent: DEFAULT_PRICING_POLICY.serviceFeePercent,
      shopperCommissionPercent: DEFAULT_PRICING_POLICY.shopperCommissionPercent,
      maxPriceVariancePercent: DEFAULT_PRICING_POLICY.maxPriceVariancePercent,
    },
  });

  // 2. Users
  const admin = await prisma.user.upsert({
    where: { phone: '+998901110001' },
    update: { fullName: 'Farrukh Admin', role: UserRole.ADMIN },
    create: {
      phone: '+998901110001',
      fullName: 'Farrukh Admin',
      role: UserRole.ADMIN,
      preferredLocale: Locale.uz,
      isActive: true,
    },
  });

  const operator = await prisma.user.upsert({
    where: { phone: '+998901110002' },
    update: { fullName: 'Dilnoza Operator', role: UserRole.OPERATOR },
    create: {
      phone: '+998901110002',
      fullName: 'Dilnoza Operator',
      role: UserRole.OPERATOR,
      preferredLocale: Locale.uz,
      isActive: true,
    },
  });

  const azizbek = await prisma.user.upsert({
    where: { phone: '+998902220001' },
    update: { fullName: 'Azizbek Shopper', role: UserRole.SHOPPER },
    create: {
      phone: '+998902220001',
      fullName: 'Azizbek Shopper',
      role: UserRole.SHOPPER,
      preferredLocale: Locale.uz,
      isActive: true,
    },
  });

  await prisma.shopperProfile.upsert({
    where: { userId: azizbek.id },
    update: {
      status: ShopperVerificationStatus.APPROVED,
      isOnline: true,
      vehicleType: VehicleType.CAR,
    },
    create: {
      userId: azizbek.id,
      status: ShopperVerificationStatus.APPROVED,
      isOnline: true,
      vehicleType: VehicleType.CAR,
      verificationNote: 'Hujjatlar tasdiqlangan (Cobalt avtomobil)',
      ratingAvg: 4.9,
      ratingCount: 32,
      completedOrdersCount: 38,
      balance: 125000,
    },
  });

  const sardor = await prisma.user.upsert({
    where: { phone: '+998902220002' },
    update: { fullName: 'Sardor Shopper', role: UserRole.SHOPPER },
    create: {
      phone: '+998902220002',
      fullName: 'Sardor Shopper',
      role: UserRole.SHOPPER,
      preferredLocale: Locale.uz,
      isActive: true,
    },
  });

  await prisma.shopperProfile.upsert({
    where: { userId: sardor.id },
    update: {
      status: ShopperVerificationStatus.APPROVED,
      isOnline: true,
      vehicleType: VehicleType.SCOOTER,
    },
    create: {
      userId: sardor.id,
      status: ShopperVerificationStatus.APPROVED,
      isOnline: true,
      vehicleType: VehicleType.SCOOTER,
      verificationNote: 'Skuter kuryer tasdiqlangan',
      ratingAvg: 4.8,
      ratingCount: 19,
      completedOrdersCount: 24,
      balance: 84000,
    },
  });

  const jasur = await prisma.user.upsert({
    where: { phone: '+998902220003' },
    update: { fullName: 'Jasur Kuryer', role: UserRole.SHOPPER },
    create: {
      phone: '+998902220003',
      fullName: 'Jasur Kuryer',
      role: UserRole.SHOPPER,
      preferredLocale: Locale.uz,
      isActive: true,
    },
  });

  await prisma.shopperProfile.upsert({
    where: { userId: jasur.id },
    update: {
      status: ShopperVerificationStatus.PENDING,
      isOnline: false,
      vehicleType: VehicleType.BICYCLE,
    },
    create: {
      userId: jasur.id,
      status: ShopperVerificationStatus.PENDING,
      isOnline: false,
      vehicleType: VehicleType.BICYCLE,
      verificationNote: 'Ariza tekshiruvda',
      ratingAvg: 0,
      ratingCount: 0,
      completedOrdersCount: 0,
      balance: 0,
    },
  });

  const malika = await prisma.user.upsert({
    where: { phone: '+998903330001' },
    update: { fullName: 'Malika Karimova', role: UserRole.CUSTOMER },
    create: {
      phone: '+998903330001',
      fullName: 'Malika Karimova',
      role: UserRole.CUSTOMER,
      preferredLocale: Locale.uz,
      isActive: true,
    },
  });

  const javohir = await prisma.user.upsert({
    where: { phone: '+998903330002' },
    update: { fullName: 'Javohir Toshmatov', role: UserRole.CUSTOMER },
    create: {
      phone: '+998903330002',
      fullName: 'Javohir Toshmatov',
      role: UserRole.CUSTOMER,
      preferredLocale: Locale.ru,
      isActive: true,
    },
  });

  // 3. Addresses for customers (idempotent check by count)
  const malikaAddressesCount = await prisma.address.count({
    where: { userId: malika.id },
  });
  if (malikaAddressesCount === 0) {
    await prisma.address.createMany({
      data: [
        {
          userId: malika.id,
          label: 'Uy',
          addressText: 'Toshkent, Yunusobod tumani, 11-kvartal, 24-uy',
          lat: 41.3621,
          lng: 69.2912,
          entrance: '2',
          floor: '4',
          apartment: '18',
          comment: 'Domofon 18#, lift ishlaydi',
          isDefault: true,
        },
        {
          userId: malika.id,
          label: 'Ofis',
          addressText: 'Toshkent, Amir Temur shoh ko‘chasi, 107B',
          lat: 41.3385,
          lng: 69.2845,
          entrance: 'A',
          floor: '6',
          apartment: '604',
          comment: 'Resepshenga qo‘ng‘iroq qiling',
          isDefault: false,
        },
      ],
    });
  }

  const javohirAddressesCount = await prisma.address.count({
    where: { userId: javohir.id },
  });
  if (javohirAddressesCount === 0) {
    await prisma.address.create({
      data: {
        userId: javohir.id,
        label: 'Dom',
        addressText: 'Toshkent, Chilonzor tumani, 7-kvartal, 15-uy',
        lat: 41.2842,
        lng: 69.2115,
        entrance: '1',
        floor: '3',
        apartment: '9',
        comment: 'Oq darvoza oldida kutaman',
        isDefault: true,
      },
    });
  }

  // 4. StoreChains & StoreBranches
  const korzinka = await prisma.storeChain.upsert({
    where: { slug: 'korzinka' },
    update: { name: 'Korzinka', accentColor: '#E31E24' },
    create: {
      name: 'Korzinka',
      slug: 'korzinka',
      accentColor: '#E31E24',
      logoUrl: null,
      isActive: true,
    },
  });

  const makro = await prisma.storeChain.upsert({
    where: { slug: 'makro' },
    update: { name: 'Makro', accentColor: '#00A651' },
    create: {
      name: 'Makro',
      slug: 'makro',
      accentColor: '#00A651',
      logoUrl: null,
      isActive: true,
    },
  });

  const havas = await prisma.storeChain.upsert({
    where: { slug: 'havas' },
    update: { name: 'Havas', accentColor: '#FF6B00' },
    create: {
      name: 'Havas',
      slug: 'havas',
      accentColor: '#FF6B00',
      logoUrl: null,
      isActive: true,
    },
  });

  const branchSpecs = [
    {
      chainId: korzinka.id,
      name: 'Korzinka Yunusobod 19-kvartal',
      addressText: 'Yunusobod tumani, 19-kvartal, Yangi Shahar ko‘chasi, 12',
      lat: 41.3665,
      lng: 69.2865,
      workingHours: '08:00 - 23:00',
    },
    {
      chainId: korzinka.id,
      name: 'Korzinka Chilonzor 9-kvartal',
      addressText: 'Chilonzor tumani, 9-kvartal, Qatortol ko‘chasi, 60',
      lat: 41.2792,
      lng: 69.2054,
      workingHours: '08:00 - 23:00',
    },
    {
      chainId: korzinka.id,
      name: "Korzinka Amir Temur shoh ko'chasi",
      addressText: "Yunusobod tumani, Amir Temur shoh ko'chasi, 62",
      lat: 41.3168,
      lng: 69.2816,
      workingHours: '07:00 - 00:00',
    },
    {
      chainId: makro.id,
      name: 'Makro Sergeli',
      addressText: 'Sergeli tumani, Yangi Sergeli ko‘chasi, 21',
      lat: 41.2248,
      lng: 69.2225,
      workingHours: '08:00 - 23:00',
    },
    {
      chainId: makro.id,
      name: 'Makro Sebzor',
      addressText: 'Olmazor tumani, Sebzor dahasi, 8',
      lat: 41.3338,
      lng: 69.2543,
      workingHours: '08:00 - 23:00',
    },
    {
      chainId: havas.id,
      name: 'Havas Oybek',
      addressText: 'Mirobod tumani, Oybek ko‘chasi, 44',
      lat: 41.2981,
      lng: 69.2724,
      workingHours: '08:00 - 22:30',
    },
    {
      chainId: havas.id,
      name: 'Havas Bodomzor',
      addressText: 'Yunusobod tumani, Bodomzor yo‘li, 18',
      lat: 41.3412,
      lng: 69.2861,
      workingHours: '08:00 - 22:30',
    },
  ];

  const branches: Array<{ id: string; name: string; addressText: string; lat: number; lng: number }> = [];
  for (const spec of branchSpecs) {
    let existing = await prisma.storeBranch.findFirst({
      where: { chainId: spec.chainId, name: spec.name },
    });
    if (!existing) {
      existing = await prisma.storeBranch.create({
        data: { ...spec, isActive: true },
      });
    }
    branches.push(existing);
  }

  // 5. Categories
  const categorySpecs = [
    {
      slug: 'meva-sabzavotlar',
      nameUz: 'Meva va sabzavotlar',
      nameRu: 'Фрукты и овощи',
      sortOrder: 1,
    },
    {
      slug: 'sut-nonushta',
      nameUz: 'Sut va nonushta',
      nameRu: 'Молочное и завтрак',
      sortOrder: 2,
    },
    {
      slug: 'gosht-parranda',
      nameUz: 'Go‘sht va parranda',
      nameRu: 'Мясо и птица',
      sortOrder: 3,
    },
    {
      slug: 'non-pishiriqlar',
      nameUz: 'Non va pishiriqlar',
      nameRu: 'Хлеб и выпечка',
      sortOrder: 4,
    },
    {
      slug: 'ichimliklar',
      nameUz: 'Ichimliklar',
      nameRu: 'Напитки',
      sortOrder: 5,
    },
    {
      slug: 'maishiy-oziq-ovqat',
      nameUz: 'Maishiy va oziq-ovqat',
      nameRu: 'Бакалея и бытовые товары',
      sortOrder: 6,
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categorySpecs) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        nameUz: cat.nameUz,
        nameRu: cat.nameRu,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categoryMap.set(cat.slug, saved.id);
  }

  // 6. 38 Realistic Uzbek Grocery Products
  const productSpecs: Array<{
    sku: string;
    categorySlug: string;
    nameUz: string;
    nameRu: string;
    descriptionUz: string;
    descriptionRu: string;
    unit: ProductUnit;
    basePrice: number;
  }> = [
    // Meva va sabzavotlar (8)
    {
      sku: 'BZ-FRU-001',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Qizil olma (Semerenko / Starkrimson)',
      nameRu: 'Яблоки красные отборные',
      descriptionUz: 'Yangi uzilgan shirador qizil olma, 1 kg',
      descriptionRu: 'Свежие сочные красные яблоки, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 16000,
    },
    {
      sku: 'BZ-FRU-002',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Banan (Ekvador)',
      nameRu: 'Бананы (Эквадор)',
      descriptionUz: 'Sariq pishgan banan, 1 kg',
      descriptionRu: 'Спелые жёлтые бананы, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 24000,
    },
    {
      sku: 'BZ-FRU-003',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Pushti pomidor (Toshkent)',
      nameRu: 'Помидоры розовые (Ташкент)',
      descriptionUz: 'Mahalliy shirin pushti pomidor, 1 kg',
      descriptionRu: 'Местные сладкие розовые томаты, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 22000,
    },
    {
      sku: 'BZ-FRU-004',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Bodring (Orzu)',
      nameRu: 'Огурцы свежие грунтовые',
      descriptionUz: 'Qarsildoq yangi bodring, 1 kg',
      descriptionRu: 'Хрустящие свежие огурцы, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 14000,
    },
    {
      sku: 'BZ-FRU-005',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Yangi kartoshka',
      nameRu: 'Картофель молодой отборный',
      descriptionUz: 'Tozalangan yirik kartoshka, 1 kg',
      descriptionRu: 'Крупный отборный картофель, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 8500,
    },
    {
      sku: 'BZ-FRU-006',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Sariq piyoz',
      nameRu: 'Лук репчатый жёлтый',
      descriptionUz: 'Quruq saralangan piyoz, 1 kg',
      descriptionRu: 'Отборный репчатый лук, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 5500,
    },
    {
      sku: 'BZ-FRU-007',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Sariq sabzi (Osh uchun)',
      nameRu: 'Морковь жёлтая для плова',
      descriptionUz: 'O‘zbek oshi uchun sara sariq sabzi, 1 kg',
      descriptionRu: 'Отборная жёлтая морковь для плова, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 6500,
    },
    {
      sku: 'BZ-FRU-008',
      categorySlug: 'meva-sabzavotlar',
      nameUz: 'Limon (Mirzacho‘l)',
      nameRu: 'Лимоны (Мирзачуль)',
      descriptionUz: 'Xushbo‘y sariq limon, 1 dona',
      descriptionRu: 'Ароматные тонкокорые лимоны, 1 шт',
      unit: ProductUnit.PIECE,
      basePrice: 4000,
    },

    // Sut va nonushta (7)
    {
      sku: 'BZ-DAI-001',
      categorySlug: 'sut-nonushta',
      nameUz: 'Sut Musaffo 3.2% 1L',
      nameRu: 'Молоко Musaffo 3.2% 1л',
      descriptionUz: 'Tabiiy pasterizatsiyalangan sut, 1 litr',
      descriptionRu: 'Натуральное пастеризованное молоко, 1 л',
      unit: ProductUnit.LITER,
      basePrice: 14500,
    },
    {
      sku: 'BZ-DAI-002',
      categorySlug: 'sut-nonushta',
      nameUz: 'Tuxum (C1) 10 dona',
      nameRu: 'Яйцо куриное С1 (10 шт)',
      descriptionUz: 'Yangi tovuq tuxumi, 10 donalik qadoq',
      descriptionRu: 'Свежие куриные яйца категории С1, 10 шт',
      unit: ProductUnit.PIECE,
      basePrice: 19000,
    },
    {
      sku: 'BZ-DAI-003',
      categorySlug: 'sut-nonushta',
      nameUz: 'Qaymoq Dobroe Derevenskoe 20% 400g',
      nameRu: 'Сметана 20% (400 г)',
      descriptionUz: 'Quyuq tabiiy qaymoq/smetana',
      descriptionRu: 'Густая натуральная сметана 20%',
      unit: ProductUnit.PIECE,
      basePrice: 17500,
    },
    {
      sku: 'BZ-DAI-004',
      categorySlug: 'sut-nonushta',
      nameUz: 'Tvorog Kamilka 5% 300g',
      nameRu: 'Творог Kamilka 5% (300 г)',
      descriptionUz: 'Nonushta uchun yangi tvorog',
      descriptionRu: 'Свежий творог к завтраку',
      unit: ProductUnit.PIECE,
      basePrice: 16500,
    },
    {
      sku: 'BZ-DAI-005',
      categorySlug: 'sut-nonushta',
      nameUz: 'Sariyog‘ President 82% 200g',
      nameRu: 'Масло сливочное 82% (200 г)',
      descriptionUz: 'Yuqori sifatli sariyog‘',
      descriptionRu: 'Натуральное сливочное масло 82%',
      unit: ProductUnit.PIECE,
      basePrice: 36000,
    },
    {
      sku: 'BZ-DAI-006',
      categorySlug: 'sut-nonushta',
      nameUz: 'Qatiq Bio-Kefir 1L',
      nameRu: 'Кефир / Катык 1л',
      descriptionUz: 'Foydali nordon sut ichimligi, 1 litr',
      descriptionRu: 'Полезный кисломолочный кефир, 1 л',
      unit: ProductUnit.LITER,
      basePrice: 13500,
    },
    {
      sku: 'BZ-DAI-007',
      categorySlug: 'sut-nonushta',
      nameUz: 'Pishloq Gollandskiy 250g',
      nameRu: 'Сыр Голландский (250 г)',
      descriptionUz: 'Buterbrod va pitsa uchun pishloq',
      descriptionRu: 'Классический полутвёрдый сыр, 250 г',
      unit: ProductUnit.PIECE,
      basePrice: 34000,
    },

    // Go'sht va parranda (6)
    {
      sku: 'BZ-MEA-001',
      categorySlug: 'gosht-parranda',
      nameUz: 'Qo‘y go‘shti (Suyaksiz lahm)',
      nameRu: 'Баранина (мякоть без кости)',
      descriptionUz: 'Halol yangi qo‘y go‘shti, 1 kg',
      descriptionRu: 'Свежая халяль баранина, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 115000,
    },
    {
      sku: 'BZ-MEA-002',
      categorySlug: 'gosht-parranda',
      nameUz: 'Mol go‘shti (Lahm)',
      nameRu: 'Говядина (мякоть)',
      descriptionUz: 'Yangi halol mol go‘shti, 1 kg',
      descriptionRu: 'Свежая халяль говядина, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 108000,
    },
    {
      sku: 'BZ-MEA-003',
      categorySlug: 'gosht-parranda',
      nameUz: 'Mol go‘shti qiymasi',
      nameRu: 'Фарш говяжий свежий',
      descriptionUz: 'Yog‘siz sara mol go‘shti qiymasi, 1 kg',
      descriptionRu: 'Свежий говяжий фарш, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 92000,
    },
    {
      sku: 'BZ-MEA-004',
      categorySlug: 'gosht-parranda',
      nameUz: 'Tovuq filesi (Saxovat)',
      nameRu: 'Филе куриной грудки (Saxovat)',
      descriptionUz: 'Sovutilgan tovuq ko‘krak filesi, 1 kg',
      descriptionRu: 'Охлаждённое филе куриной грудки, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 52000,
    },
    {
      sku: 'BZ-MEA-005',
      categorySlug: 'gosht-parranda',
      nameUz: 'Tovuq oyoqchalari (Golen)',
      nameRu: 'Голень куриная охлаждённая',
      descriptionUz: 'Pechda va qovurishga mos tovuq oyoqchalari, 1 kg',
      descriptionRu: 'Охлаждённая куриная голень, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 38000,
    },
    {
      sku: 'BZ-MEA-006',
      categorySlug: 'gosht-parranda',
      nameUz: 'Halol kolbasa (Sherin Doktor)',
      nameRu: 'Колбаса варёная халяль (Sherin)',
      descriptionUz: 'Mol go‘shtidan qaynatilgan halol kolbasa, 450g',
      descriptionRu: 'Варёная халяль колбаса из говядины, 450 г',
      unit: ProductUnit.PIECE,
      basePrice: 39000,
    },

    // Non va pishiriqlar (5)
    {
      sku: 'BZ-BAK-001',
      categorySlug: 'non-pishiriqlar',
      nameUz: 'Korzinka non (Issiq patir)',
      nameRu: 'Лепёшка горячая (Korzinka)',
      descriptionUz: 'Tandirdan yangi chiqqan o‘zbek noni',
      descriptionRu: 'Свежая горячая узбекская лепёшка',
      unit: ProductUnit.PIECE,
      basePrice: 4500,
    },
    {
      sku: 'BZ-BAK-002',
      categorySlug: 'non-pishiriqlar',
      nameUz: 'Samarqand patiri (Katta)',
      nameRu: 'Самаркандский патыр большой',
      descriptionUz: 'Kunjutli mazali katta patir non',
      descriptionRu: 'Сдобный самаркандский патыр с кунжутом',
      unit: ProductUnit.PIECE,
      basePrice: 9000,
    },
    {
      sku: 'BZ-BAK-003',
      categorySlug: 'non-pishiriqlar',
      nameUz: 'Tost noni (Kesilgan)',
      nameRu: 'Хлеб тостовый нарезной',
      descriptionUz: 'Nonushta buterbrodlari uchun yumshoq tost non',
      descriptionRu: 'Мягкий нарезной хлеб для тостов',
      unit: ProductUnit.PIECE,
      basePrice: 8500,
    },
    {
      sku: 'BZ-BAK-004',
      categorySlug: 'non-pishiriqlar',
      nameUz: 'Lavash xamiri (5 dona)',
      nameRu: 'Лаваш тонкий (5 листов)',
      descriptionUz: 'Rulet va lavash tayyorlash uchun yupqa xamir',
      descriptionRu: 'Тонкий армянский лаваш, 5 листов',
      unit: ProductUnit.PIECE,
      basePrice: 11000,
    },
    {
      sku: 'BZ-BAK-005',
      categorySlug: 'non-pishiriqlar',
      nameUz: 'Shokoladli kruassan 7Days',
      nameRu: 'Круассан с шоколадом',
      descriptionUz: 'Yumshoq shokolad kremi bilan pishiriq',
      descriptionRu: 'Свежий круассан с шоколадной начинкой',
      unit: ProductUnit.PIECE,
      basePrice: 12000,
    },

    // Ichimliklar (6)
    {
      sku: 'BZ-BEV-001',
      categorySlug: 'ichimliklar',
      nameUz: 'Hydrolife gazsiz suv 1.5L',
      nameRu: 'Вода без газа Hydrolife 1.5л',
      descriptionUz: 'Toza ichimlik suvi, 1.5 litr',
      descriptionRu: 'Чистая питьевая вода без газа, 1.5 л',
      unit: ProductUnit.PIECE,
      basePrice: 4000,
    },
    {
      sku: 'BZ-BEV-002',
      categorySlug: 'ichimliklar',
      nameUz: 'Chortoq mineral suv 0.5L (Shisha)',
      nameRu: 'Вода минеральная Chortoq 0.5л',
      descriptionUz: 'Shifobaxsh gazlangan mineral suv',
      descriptionRu: 'Природная лечебно-столовая минеральная вода',
      unit: ProductUnit.PIECE,
      basePrice: 9500,
    },
    {
      sku: 'BZ-BEV-003',
      categorySlug: 'ichimliklar',
      nameUz: 'Coca-Cola 1.5L',
      nameRu: 'Coca-Cola 1.5л',
      descriptionUz: 'Salqin gazlangan ichimlik, 1.5 litr',
      descriptionRu: 'Сильногазированный напиток Coca-Cola, 1.5 л',
      unit: ProductUnit.PIECE,
      basePrice: 14000,
    },
    {
      sku: 'BZ-BEV-004',
      categorySlug: 'ichimliklar',
      nameUz: 'Bliss olcha sharbati 1L',
      nameRu: 'Сок Bliss Вишня 1л',
      descriptionUz: 'Tabiiy mevali sharbat, 1 litr',
      descriptionRu: 'Фруктовый вишнёвый сок Bliss, 1 л',
      unit: ProductUnit.LITER,
      basePrice: 15000,
    },
    {
      sku: 'BZ-BEV-005',
      categorySlug: 'ichimliklar',
      nameUz: 'Ko‘k choy (Ahmad Tea 100g)',
      nameRu: 'Чай зелёный Ahmad Tea 100 г',
      descriptionUz: 'Xushbo‘y bargli ko‘k choy',
      descriptionRu: 'Крупнолистовой зелёный чай, 100 г',
      unit: ProductUnit.PIECE,
      basePrice: 27000,
    },
    {
      sku: 'BZ-BEV-006',
      categorySlug: 'ichimliklar',
      nameUz: 'Nescafe Gold qahva 95g',
      nameRu: 'Кофе растворимый Nescafe Gold 95 г',
      descriptionUz: 'Shisha idishdagi eruvchan qahva',
      descriptionRu: 'Растворимый сублимированный кофе в стекле',
      unit: ProductUnit.PIECE,
      basePrice: 48000,
    },

    // Maishiy va oziq-ovqat (6) -> total 38 products!
    {
      sku: 'BZ-GRO-001',
      categorySlug: 'maishiy-oziq-ovqat',
      nameUz: 'Kungaboqar yog‘i (Oleyna / Zlato) 1L',
      nameRu: 'Масло подсолнечное рафинированное 1л',
      descriptionUz: 'Tozalangan hidsiz kungaboqar yog‘i, 1 litr',
      descriptionRu: 'Рафинированное дезодорированное масло, 1 л',
      unit: ProductUnit.LITER,
      basePrice: 23000,
    },
    {
      sku: 'BZ-GRO-002',
      categorySlug: 'maishiy-oziq-ovqat',
      nameUz: 'Guruch Lazer (Xorazm)',
      nameRu: 'Рис Лазер (Хорезм)',
      descriptionUz: 'Osh uchun sara oq lazer guruch, 1 kg',
      descriptionRu: 'Отборный хорезмский рис Лазер для плова, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 28000,
    },
    {
      sku: 'BZ-GRO-003',
      categorySlug: 'maishiy-oziq-ovqat',
      nameUz: 'Shakar (Oq kristall) 1kg',
      nameRu: 'Сахар-песок белый 1 кг',
      descriptionUz: 'Qadoqlangan toza oq shakar, 1 kg',
      descriptionRu: 'Фасованный белый сахар-песок, 1 кг',
      unit: ProductUnit.KG,
      basePrice: 14500,
    },
    {
      sku: 'BZ-GRO-004',
      categorySlug: 'maishiy-oziq-ovqat',
      nameUz: 'Bug‘doy uni (Oliy nav) 2kg',
      nameRu: 'Мука пшеничная высший сорт 2 кг',
      descriptionUz: 'Somsa va pishiriqlar uchun oliy navli un',
      descriptionRu: 'Пшеничная мука высшего сорта, 2 кг',
      unit: ProductUnit.PIECE,
      basePrice: 19500,
    },
    {
      sku: 'BZ-GRO-005',
      categorySlug: 'maishiy-oziq-ovqat',
      nameUz: 'Makaron Makfa (Spagetti) 450g',
      nameRu: 'Макароны Makfa спагетти 450 г',
      descriptionUz: 'Qattiq bug‘doy navidan spagetti',
      descriptionRu: 'Спагетти из твёрдых сортов пшеницы',
      unit: ProductUnit.PIECE,
      basePrice: 13000,
    },
    {
      sku: 'BZ-GRO-006',
      categorySlug: 'maishiy-oziq-ovqat',
      nameUz: 'Fairy idish yuvish geli 450ml',
      nameRu: 'Средство для посуды Fairy 450 мл',
      descriptionUz: 'Yog‘ni tez ketkazuvchi idish yuvish vositasi',
      descriptionRu: 'Эффективный гель для мытья посуды, 450 мл',
      unit: ProductUnit.PIECE,
      basePrice: 21000,
    },
  ];

  const productsBySku = new Map<string, { id: string; nameUz: string; unit: ProductUnit; basePrice: number }>();

  for (const p of productSpecs) {
    const categoryId = categoryMap.get(p.categorySlug)!;
    const saved = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        categoryId,
        nameUz: p.nameUz,
        nameRu: p.nameRu,
        descriptionUz: p.descriptionUz,
        descriptionRu: p.descriptionRu,
        unit: p.unit,
        imageUrl: null,
        isActive: true,
      },
      create: {
        sku: p.sku,
        categoryId,
        nameUz: p.nameUz,
        nameRu: p.nameRu,
        descriptionUz: p.descriptionUz,
        descriptionRu: p.descriptionRu,
        unit: p.unit,
        imageUrl: null,
        isActive: true,
      },
    });
    productsBySku.set(p.sku, {
      id: saved.id,
      nameUz: saved.nameUz,
      unit: saved.unit,
      basePrice: p.basePrice,
    });
  }

  // Create StoreProduct offerings across all 7 branches
  for (let bIdx = 0; bIdx < branches.length; bIdx++) {
    const branch = branches[bIdx];
    for (const p of productSpecs) {
      const product = productsBySku.get(p.sku)!;
      // Subtle realistic price variance across chains (+/- 500 UZS) rounded to 500
      const delta = ((bIdx % 3) - 1) * 500;
      const estimatedPrice = Math.max(1000, product.basePrice + delta);
      await prisma.storeProduct.upsert({
        where: {
          branchId_productId: {
            branchId: branch.id,
            productId: product.id,
          },
        },
        update: {},
        create: {
          branchId: branch.id,
          productId: product.id,
          estimatedPrice,
          inStock: true,
        },
      });
    }
  }

  // Helper to fetch StoreProduct for sample orders
  const getBranchOffering = async (branchId: string, sku: string) => {
    const prod = productsBySku.get(sku)!;
    const sp = await prisma.storeProduct.findUniqueOrThrow({
      where: {
        branchId_productId: { branchId, productId: prod.id },
      },
    });
    return { prod, sp };
  };

  // 7. Pre-seed 3 sample orders in different states
  const policy = {
    baseDeliveryFee: pricing.baseDeliveryFee,
    perKmFee: pricing.perKmFee,
    freeDeliveryThreshold: pricing.freeDeliveryThreshold,
    serviceFeePercent: pricing.serviceFeePercent,
    shopperCommissionPercent: pricing.shopperCommissionPercent,
    maxPriceVariancePercent: pricing.maxPriceVariancePercent,
  };

  // Order 1: BZ-1001 (SEARCHING_SHOPPER, created 15 mins ago so staleUnassignedOrders alert triggers)
  const existingOrder1 = await prisma.order.findUnique({
    where: { orderNumber: 'BZ-1001' },
  });
  if (!existingOrder1) {
    const branch1 = branches[0]; // Korzinka Yunusobod 19-kvartal
    const addr1 = {
      label: 'Uy',
      addressText: 'Toshkent, Yunusobod tumani, 11-kvartal, 24-uy',
      lat: 41.3621,
      lng: 69.2912,
      entrance: '2',
      floor: '4',
      apartment: '18',
      comment: 'Domofon 18#, lift ishlaydi',
    };
    const distance1 = calculateDistanceKm(branch1.lat, branch1.lng, addr1.lat, addr1.lng);
    const o1Apple = await getBranchOffering(branch1.id, 'BZ-FRU-001');
    const o1Milk = await getBranchOffering(branch1.id, 'BZ-DAI-001');
    const o1Bread = await getBranchOffering(branch1.id, 'BZ-BAK-001');

    const estItems1 =
      Math.round(o1Apple.sp.estimatedPrice * 2) +
      Math.round(o1Milk.sp.estimatedPrice * 2) +
      Math.round(o1Bread.sp.estimatedPrice * 3);
    const totals1 = calculateOrderTotals({
      itemsSubtotal: estItems1,
      distanceKm: distance1,
      pricing: policy,
    });
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);

    await prisma.order.create({
      data: {
        orderNumber: 'BZ-1001',
        status: OrderStatus.SEARCHING_SHOPPER,
        customerId: malika.id,
        shopperId: null,
        storeBranchId: branch1.id,
        addressSnapshot: addr1,
        addressText: addr1.addressText,
        distanceKm: distance1,
        substitutionPolicy: SubstitutionPolicy.ASK_ME,
        paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        paymentStatus: PaymentStatus.PENDING,
        deliveryPin: '4821',
        estimatedItemsTotal: totals1.itemsSubtotal,
        serviceFee: totals1.serviceFee,
        deliveryFee: totals1.deliveryFee,
        estimatedTotal: totals1.total,
        shopperEarning: totals1.shopperEarning,
        platformCommission: totals1.platformCommission,
        createdAt: fifteenMinAgo,
        items: {
          create: [
            {
              productId: o1Apple.prod.id,
              storeProductId: o1Apple.sp.id,
              nameSnapshot: o1Apple.prod.nameUz,
              unit: o1Apple.prod.unit,
              requestedQty: 2,
              estimatedUnitPrice: o1Apple.sp.estimatedPrice,
              status: OrderItemStatus.PENDING,
              substitutionPolicy: SubstitutionPolicy.ASK_ME,
              note: 'Qattiqroq va qizilroqlaridan tanlang',
            },
            {
              productId: o1Milk.prod.id,
              storeProductId: o1Milk.sp.id,
              nameSnapshot: o1Milk.prod.nameUz,
              unit: o1Milk.prod.unit,
              requestedQty: 2,
              estimatedUnitPrice: o1Milk.sp.estimatedPrice,
              status: OrderItemStatus.PENDING,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
            {
              productId: o1Bread.prod.id,
              storeProductId: o1Bread.sp.id,
              nameSnapshot: o1Bread.prod.nameUz,
              unit: o1Bread.prod.unit,
              requestedQty: 3,
              estimatedUnitPrice: o1Bread.sp.estimatedPrice,
              status: OrderItemStatus.PENDING,
              substitutionPolicy: SubstitutionPolicy.REMOVE_ITEM,
            },
            {
              productId: null,
              storeProductId: null,
              nameSnapshot: 'Yangi ko‘katlar to‘plami (ukrop + kashnich)',
              customName: 'Yangi ko‘katlar to‘plami (ukrop + kashnich)',
              unit: ProductUnit.PIECE,
              requestedQty: 2,
              estimatedUnitPrice: 0,
              status: OrderItemStatus.PENDING,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
              note: 'Bozorlik rastasidan yangisini oling',
            },
          ],
        },
      },
    });
  }

  // Order 2: BZ-1002 (PICKING assigned to Azizbek, with chat & substitution proposal)
  const existingOrder2 = await prisma.order.findUnique({
    where: { orderNumber: 'BZ-1002' },
  });
  if (!existingOrder2) {
    const branch2 = branches[1]; // Korzinka Chilonzor 9-kvartal
    const addr2 = {
      label: 'Dom',
      addressText: 'Toshkent, Chilonzor tumani, 7-kvartal, 15-uy',
      lat: 41.2842,
      lng: 69.2115,
      entrance: '1',
      floor: '3',
      apartment: '9',
      comment: 'Oq darvoza oldida kutaman',
    };
    const distance2 = calculateDistanceKm(branch2.lat, branch2.lng, addr2.lat, addr2.lng);
    const o2Meat = await getBranchOffering(branch2.id, 'BZ-MEA-001');
    const o2Rice = await getBranchOffering(branch2.id, 'BZ-GRO-002');
    const o2Oil = await getBranchOffering(branch2.id, 'BZ-GRO-001');
    const o2Carrot = await getBranchOffering(branch2.id, 'BZ-FRU-007');

    const estItems2 =
      Math.round(o2Meat.sp.estimatedPrice * 1.5) +
      Math.round(o2Rice.sp.estimatedPrice * 2) +
      Math.round(o2Oil.sp.estimatedPrice * 1) +
      Math.round(o2Carrot.sp.estimatedPrice * 2);
    const totals2 = calculateOrderTotals({
      itemsSubtotal: estItems2,
      distanceKm: distance2,
      pricing: policy,
    });

    await prisma.order.create({
      data: {
        orderNumber: 'BZ-1002',
        status: OrderStatus.PICKING,
        customerId: javohir.id,
        shopperId: azizbek.id,
        storeBranchId: branch2.id,
        addressSnapshot: addr2,
        addressText: addr2.addressText,
        distanceKm: distance2,
        substitutionPolicy: SubstitutionPolicy.ASK_ME,
        paymentMethod: PaymentMethod.CARD_ON_DELIVERY,
        paymentStatus: PaymentStatus.PENDING,
        deliveryPin: '7394',
        estimatedItemsTotal: totals2.itemsSubtotal,
        serviceFee: totals2.serviceFee,
        deliveryFee: totals2.deliveryFee,
        estimatedTotal: totals2.total,
        shopperEarning: totals2.shopperEarning,
        platformCommission: totals2.platformCommission,
        assignedAt: new Date(Date.now() - 18 * 60 * 1000),
        items: {
          create: [
            {
              productId: o2Meat.prod.id,
              storeProductId: o2Meat.sp.id,
              nameSnapshot: o2Meat.prod.nameUz,
              unit: o2Meat.prod.unit,
              requestedQty: 1.5,
              estimatedUnitPrice: o2Meat.sp.estimatedPrice,
              actualQty: 1.55,
              actualUnitPrice: o2Meat.sp.estimatedPrice,
              status: OrderItemStatus.FOUND,
              substitutionPolicy: SubstitutionPolicy.ASK_ME,
            },
            {
              productId: o2Rice.prod.id,
              storeProductId: o2Rice.sp.id,
              nameSnapshot: o2Rice.prod.nameUz,
              unit: o2Rice.prod.unit,
              requestedQty: 2,
              estimatedUnitPrice: o2Rice.sp.estimatedPrice,
              status: OrderItemStatus.SUBSTITUTION_PROPOSED,
              substitutionPolicy: SubstitutionPolicy.ASK_ME,
              replacementName: 'Guruch Alanga (Xorazm, 2 kg)',
              replacementPrice: 26500,
              note: 'Lazer tugab qolibdi, Alanga juda yaxshi',
            },
            {
              productId: o2Oil.prod.id,
              storeProductId: o2Oil.sp.id,
              nameSnapshot: o2Oil.prod.nameUz,
              unit: o2Oil.prod.unit,
              requestedQty: 1,
              estimatedUnitPrice: o2Oil.sp.estimatedPrice,
              actualQty: 1,
              actualUnitPrice: o2Oil.sp.estimatedPrice,
              status: OrderItemStatus.FOUND,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
            {
              productId: o2Carrot.prod.id,
              storeProductId: o2Carrot.sp.id,
              nameSnapshot: o2Carrot.prod.nameUz,
              unit: o2Carrot.prod.unit,
              requestedQty: 2,
              estimatedUnitPrice: o2Carrot.sp.estimatedPrice,
              status: OrderItemStatus.PENDING,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
          ],
        },
        messages: {
          create: [
            {
              senderId: azizbek.id,
              message:
                'Assalomu alaykum! Buyurtmangizni yig‘ishni boshladim. Qo‘y go‘shti juda yangi ekan, 1.55 kg oldim.',
            },
            {
              senderId: javohir.id,
              message:
                'Vaalaykum assalom! Rahmat, osh uchun sabzi ham qattiqrog‘idan tanlab bering iltimos.',
            },
            {
              senderId: azizbek.id,
              message:
                'Albatta! Lazer guruch qolmagan ekan, Xorazm Alanga guruchini almashtirishga taklif yubordim.',
            },
          ],
        },
      },
    });
  }

  // Order 3: BZ-1003 (DELIVERED by Azizbek with ledger transactions)
  const existingOrder3 = await prisma.order.findUnique({
    where: { orderNumber: 'BZ-1003' },
  });
  if (!existingOrder3) {
    const branch3 = branches[4]; // Makro Sebzor
    const addr3 = {
      label: 'Ofis',
      addressText: 'Toshkent, Amir Temur shoh ko‘chasi, 107B',
      lat: 41.3385,
      lng: 69.2845,
      entrance: 'A',
      floor: '6',
      apartment: '604',
      comment: 'Resepshenga qo‘ng‘iroq qiling',
    };
    const distance3 = calculateDistanceKm(branch3.lat, branch3.lng, addr3.lat, addr3.lng);
    const o3Eggs = await getBranchOffering(branch3.id, 'BZ-DAI-002');
    const o3Cheese = await getBranchOffering(branch3.id, 'BZ-DAI-007');
    const o3Coffee = await getBranchOffering(branch3.id, 'BZ-BEV-006');
    const o3Juice = await getBranchOffering(branch3.id, 'BZ-BEV-004');

    const estItems3 =
      o3Eggs.sp.estimatedPrice * 2 +
      o3Cheese.sp.estimatedPrice * 1 +
      o3Coffee.sp.estimatedPrice * 1 +
      o3Juice.sp.estimatedPrice * 2;
    const actualItems3 = estItems3 + 2500;
    const variance3 = calculatePriceVariancePercent(estItems3, actualItems3);
    const totals3 = calculateOrderTotals({
      itemsSubtotal: actualItems3,
      distanceKm: distance3,
      pricing: policy,
    });

    const deliveredOrder = await prisma.order.create({
      data: {
        orderNumber: 'BZ-1003',
        status: OrderStatus.DELIVERED,
        customerId: malika.id,
        shopperId: azizbek.id,
        storeBranchId: branch3.id,
        addressSnapshot: addr3,
        addressText: addr3.addressText,
        distanceKm: distance3,
        substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
        paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        paymentStatus: PaymentStatus.PAID,
        deliveryPin: '5190',
        estimatedItemsTotal: estItems3,
        actualItemsTotal: totals3.itemsSubtotal,
        serviceFee: totals3.serviceFee,
        deliveryFee: totals3.deliveryFee,
        estimatedTotal: estItems3 + totals3.serviceFee + totals3.deliveryFee,
        finalTotal: totals3.total,
        shopperEarning: totals3.shopperEarning,
        platformCommission: totals3.platformCommission,
        priceVariancePercent: variance3,
        requiresPriceApproval: false,
        customerRating: 5,
        customerReview: 'Juda tez va tartibli yetkazib berishdi, rahmat!',
        assignedAt: new Date(Date.now() - 120 * 60 * 1000),
        checkoutAt: new Date(Date.now() - 95 * 60 * 1000),
        deliveredAt: new Date(Date.now() - 75 * 60 * 1000),
        items: {
          create: [
            {
              productId: o3Eggs.prod.id,
              storeProductId: o3Eggs.sp.id,
              nameSnapshot: o3Eggs.prod.nameUz,
              unit: o3Eggs.prod.unit,
              requestedQty: 2,
              estimatedUnitPrice: o3Eggs.sp.estimatedPrice,
              actualQty: 2,
              actualUnitPrice: o3Eggs.sp.estimatedPrice,
              status: OrderItemStatus.FOUND,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
            {
              productId: o3Cheese.prod.id,
              storeProductId: o3Cheese.sp.id,
              nameSnapshot: o3Cheese.prod.nameUz,
              unit: o3Cheese.prod.unit,
              requestedQty: 1,
              estimatedUnitPrice: o3Cheese.sp.estimatedPrice,
              actualQty: 1,
              actualUnitPrice: o3Cheese.sp.estimatedPrice + 2500,
              status: OrderItemStatus.FOUND,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
            {
              productId: o3Coffee.prod.id,
              storeProductId: o3Coffee.sp.id,
              nameSnapshot: o3Coffee.prod.nameUz,
              unit: o3Coffee.prod.unit,
              requestedQty: 1,
              estimatedUnitPrice: o3Coffee.sp.estimatedPrice,
              actualQty: 1,
              actualUnitPrice: o3Coffee.sp.estimatedPrice,
              status: OrderItemStatus.FOUND,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
            {
              productId: o3Juice.prod.id,
              storeProductId: o3Juice.sp.id,
              nameSnapshot: o3Juice.prod.nameUz,
              unit: o3Juice.prod.unit,
              requestedQty: 2,
              estimatedUnitPrice: o3Juice.sp.estimatedPrice,
              actualQty: 2,
              actualUnitPrice: o3Juice.sp.estimatedPrice,
              status: OrderItemStatus.FOUND,
              substitutionPolicy: SubstitutionPolicy.BEST_MATCH,
            },
          ],
        },
        ledgerTransactions: {
          create: [
            {
              shopperId: azizbek.id,
              type: LedgerEntryType.SHOPPER_EARNING,
              amount: totals3.shopperEarning,
              description: 'Buyurtma BZ-1003 yetkazish daromadi',
            },
            {
              shopperId: azizbek.id,
              type: LedgerEntryType.PLATFORM_COMMISSION,
              amount: totals3.platformCommission,
              description: 'Buyurtma BZ-1003 platforma komissiyasi',
            },
          ],
        },
      },
    });

    console.log(`Seeded delivered order ${deliveredOrder.orderNumber}`);
  }

  // Also ensure Sardor has a sample prior earning ledger record if none exists
  const sardorTxCount = await prisma.ledgerTransaction.count({
    where: { shopperId: sardor.id },
  });
  if (sardorTxCount === 0) {
    await prisma.ledgerTransaction.create({
      data: {
        shopperId: sardor.id,
        type: LedgerEntryType.ADJUSTMENT,
        amount: 84000,
        description: 'Boshlang‘ich hisob-kitob balansi',
      },
    });
  }

  console.log(
    `Seed completed! Users: admin=${admin.phone}, operator=${operator.phone}, shoppers=${azizbek.phone},${sardor.phone},${jasur.phone}, customers=${malika.phone},${javohir.phone}`,
  );
  console.log(
    `Chains: 3, Branches: ${branches.length}, Categories: ${categorySpecs.length}, Products: ${productSpecs.length}`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
