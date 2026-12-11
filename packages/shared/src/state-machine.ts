import {
  OrderItemStatus,
  OrderStatus,
  ProductUnit,
  SubstitutionPolicy,
} from './enums';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.CREATED]: [OrderStatus.SEARCHING_SHOPPER, OrderStatus.CANCELLED],
  [OrderStatus.SEARCHING_SHOPPER]: [OrderStatus.ASSIGNED, OrderStatus.CANCELLED],
  [OrderStatus.ASSIGNED]: [
    OrderStatus.AT_STORE,
    OrderStatus.SEARCHING_SHOPPER,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.AT_STORE]: [OrderStatus.PICKING, OrderStatus.CANCELLED],
  [OrderStatus.PICKING]: [OrderStatus.CHECKOUT_CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CHECKOUT_CONFIRMED]: [OrderStatus.ON_THE_WAY, OrderStatus.DISPUTED],
  [OrderStatus.ON_THE_WAY]: [OrderStatus.DELIVERED, OrderStatus.DISPUTED],
  [OrderStatus.DELIVERED]: [OrderStatus.DISPUTED],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.DISPUTED]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isOrderCancellableByCustomer(status: OrderStatus): boolean {
  return (
    status === OrderStatus.CREATED ||
    status === OrderStatus.SEARCHING_SHOPPER ||
    status === OrderStatus.ASSIGNED ||
    status === OrderStatus.AT_STORE ||
    status === OrderStatus.PICKING
  );
}

export function isOrderActive(status: OrderStatus): boolean {
  return (
    status !== OrderStatus.DELIVERED &&
    status !== OrderStatus.CANCELLED &&
    status !== OrderStatus.DISPUTED
  );
}

export const ORDER_STATUS_LABELS: Record<
  OrderStatus,
  { uz: string; ru: string; badgeVariant: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  CREATED: { uz: 'Yaratildi', ru: 'Создан', badgeVariant: 'neutral' },
  SEARCHING_SHOPPER: {
    uz: 'Shopper qidirilmoqda',
    ru: 'Поиск шоппера',
    badgeVariant: 'warning',
  },
  ASSIGNED: { uz: 'Shopper biriktirildi', ru: 'Шоппер назначен', badgeVariant: 'info' },
  AT_STORE: { uz: 'Do‘konda', ru: 'В магазине', badgeVariant: 'info' },
  PICKING: { uz: 'Mahsulotlar yig‘ilmoqda', ru: 'Сборка заказа', badgeVariant: 'info' },
  CHECKOUT_CONFIRMED: {
    uz: 'Kassadan o‘tildi (Chek tasdiqlandi)',
    ru: 'Оплачено на кассе',
    badgeVariant: 'warning',
  },
  ON_THE_WAY: { uz: 'Yo‘lda', ru: 'В пути', badgeVariant: 'info' },
  DELIVERED: { uz: 'Topshirildi', ru: 'Доставлен', badgeVariant: 'success' },
  CANCELLED: { uz: 'Bekor qilindi', ru: 'Отменен', badgeVariant: 'danger' },
  DISPUTED: { uz: 'Tekshiruvda (Nizo)', ru: 'Спорная ситуация', badgeVariant: 'danger' },
};

export const ITEM_STATUS_LABELS: Record<OrderItemStatus, { uz: string; ru: string }> = {
  PENDING: { uz: 'Kutilmoqda', ru: 'Ожидает' },
  FOUND: { uz: 'Topildi', ru: 'Найдено' },
  SUBSTITUTION_PROPOSED: {
    uz: 'Almashtirish taklifi',
    ru: 'Предложена замена',
  },
  SUBSTITUTED: { uz: 'Almashtirildi', ru: 'Заменено' },
  NOT_FOUND: { uz: 'Topilmadi', ru: 'Нет в наличии' },
};

export const SUBSTITUTION_POLICY_LABELS: Record<
  SubstitutionPolicy,
  { uz: string; ru: string }
> = {
  ASK_ME: { uz: 'Menga chatda so‘ralsin', ru: 'Спросить меня в чате' },
  BEST_MATCH: { uz: 'Eng yaqin o‘xshashi olinsin', ru: 'Заменить на похожий' },
  REMOVE_ITEM: { uz: 'Topilmasa olib tashlansin', ru: 'Убрать из заказа' },
};

export const UNIT_LABELS: Record<ProductUnit, { uz: string; ru: string }> = {
  PIECE: { uz: 'dona', ru: 'шт' },
  KG: { uz: 'kg', ru: 'кг' },
  LITER: { uz: 'litr', ru: 'л' },
};
