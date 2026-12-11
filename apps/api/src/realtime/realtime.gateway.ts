import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import {
  OrderDetailDto,
  OrderItemDto,
  OrderMessageDto,
  OrderSummaryDto,
  ShopperVerificationStatus,
  SOCKET_EVENTS,
  UserRole,
} from '@bozorlik/shared';
import { User } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../auth/strategies/jwt.strategy';

interface AuthenticatedSocket extends Socket {
  data: {
    user?: User;
  };
}

@WebSocketGateway({
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      const configured = (process.env.CORS_ORIGINS ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!origin || configured.length === 0 || configured.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.replace(/^Bearer\s+/i, '').trim();
    }

    const headerAuth = client.handshake.headers?.authorization;
    if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
      return headerAuth.slice(7).trim();
    }

    const queryToken = client.handshake.query?.token;
    if (typeof queryToken === 'string' && queryToken.trim()) {
      return queryToken.replace(/^Bearer\s+/i, '').trim();
    }

    return null;
  }

  async handleConnection(client: AuthenticatedSocket): Promise<void> {
    try {
      const token = this.extractToken(client);
      if (!token) {
        client.disconnect(true);
        return;
      }

      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || !user.isActive) {
        client.disconnect(true);
        return;
      }

      client.data.user = user;
      await client.join(`user:${user.id}`);

      if (user.role === UserRole.ADMIN || user.role === UserRole.OPERATOR) {
        await client.join('admin:dispatch');
      }
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket): void {
    if (client.data.user) {
      this.logger.debug(`Socket disconnected: ${client.data.user.id}`);
    }
  }

  private getAuthenticatedUser(client: AuthenticatedSocket): User {
    if (!client.data.user) {
      throw new WsException('Autentifikatsiya talab qilinadi');
    }
    return client.data.user;
  }

  private extractOrderId(payload: string | { orderId?: string }): string {
    const orderId = typeof payload === 'string' ? payload : payload?.orderId;
    if (!orderId || typeof orderId !== 'string') {
      throw new WsException('orderId talab qilinadi');
    }
    return orderId;
  }

  @SubscribeMessage(SOCKET_EVENTS.JOIN_ORDER_ROOM)
  async handleJoinOrderRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: string | { orderId?: string },
  ) {
    const user = this.getAuthenticatedUser(client);
    const orderId = this.extractOrderId(payload);

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, shopperId: true },
    });

    if (!order) {
      throw new WsException('Buyurtma topilmadi');
    }

    const isAdmin =
      user.role === UserRole.ADMIN || user.role === UserRole.OPERATOR;
    const isOwner = order.customerId === user.id;
    const isAssignedShopper = order.shopperId === user.id;

    if (!isAdmin && !isOwner && !isAssignedShopper) {
      throw new WsException('Ushbu buyurtma xonasiga ruxsat yo‘q');
    }

    const room = `order:${orderId}`;
    await client.join(room);
    return { ok: true, room };
  }

  @SubscribeMessage(SOCKET_EVENTS.LEAVE_ORDER_ROOM)
  async handleLeaveOrderRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: string | { orderId?: string },
  ) {
    const orderId = this.extractOrderId(payload);
    const room = `order:${orderId}`;
    await client.leave(room);
    return { ok: true, room };
  }

  @SubscribeMessage(SOCKET_EVENTS.JOIN_SHOPPER_POOL)
  async handleJoinShopperPool(@ConnectedSocket() client: AuthenticatedSocket) {
    const user = this.getAuthenticatedUser(client);

    if (user.role === UserRole.ADMIN || user.role === UserRole.OPERATOR) {
      await client.join('shopper:pool');
      return { ok: true, room: 'shopper:pool' };
    }

    if (user.role !== UserRole.SHOPPER) {
      throw new WsException('Faqat tasdiqlangan shopperlar uchun');
    }

    const profile = await this.prisma.shopperProfile.findUnique({
      where: { userId: user.id },
    });

    if (!profile || profile.status !== ShopperVerificationStatus.APPROVED) {
      throw new WsException('Shopper profili hali tasdiqlanmagan');
    }

    await client.join('shopper:pool');
    return { ok: true, room: 'shopper:pool' };
  }

  @SubscribeMessage(SOCKET_EVENTS.JOIN_ADMIN_DISPATCH)
  async handleJoinAdminDispatch(@ConnectedSocket() client: AuthenticatedSocket) {
    const user = this.getAuthenticatedUser(client);

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.OPERATOR) {
      throw new WsException('Faqat admin va operatorlar uchun');
    }

    await client.join('admin:dispatch');
    return { ok: true, room: 'admin:dispatch' };
  }

  emitOrderCreated(order: OrderSummaryDto): void {
    if (!this.server) return;
    this.server
      .to(['shopper:pool', 'admin:dispatch'])
      .emit(SOCKET_EVENTS.ORDER_CREATED, order);
  }

  emitOrderClaimed(payload: {
    orderId: string;
    orderNumber: string;
    shopperId: string;
  }): void {
    if (!this.server) return;
    this.server
      .to(['shopper:pool', 'admin:dispatch', `order:${payload.orderId}`])
      .emit(SOCKET_EVENTS.ORDER_CLAIMED, payload);
  }

  emitOrderUpdated(order: OrderDetailDto): void {
    if (!this.server) return;
    // Never leak customer's secret deliveryPin to shopper listeners in order:<id>
    const sanitized: OrderDetailDto = {
      ...order,
      deliveryPin: null,
    };

    this.server
      .to([`order:${order.id}`, 'admin:dispatch', 'shopper:pool'])
      .emit(SOCKET_EVENTS.ORDER_UPDATED, sanitized);
  }

  emitOrderItemUpdated(payload: {
    orderId: string;
    item: OrderItemDto;
  }): void {
    if (!this.server) return;
    this.server
      .to([`order:${payload.orderId}`, 'admin:dispatch'])
      .emit(SOCKET_EVENTS.ORDER_ITEM_UPDATED, payload);
  }

  emitChatMessage(message: OrderMessageDto): void {
    if (!this.server) return;
    this.server
      .to([`order:${message.orderId}`, 'admin:dispatch'])
      .emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
  }
}
