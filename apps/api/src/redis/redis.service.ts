import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import * as crypto from 'crypto';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private isConnected = false;
  private readonly fallbackLocks = new Map<string, { token: string; expiresAt: number }>();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const redisUrl =
      this.configService.get<string>('REDIS_URL') ?? 'redis://localhost:6380';

    try {
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        lazyConnect: true,
        retryStrategy: (times) => (times > 5 ? null : Math.min(times * 200, 2000)),
      });

      this.client.on('ready', () => {
        this.isConnected = true;
        this.logger.log('Connected to Redis');
      });

      this.client.on('error', (err) => {
        if (this.isConnected) {
          this.logger.warn(`Redis error: ${err.message}`);
        }
        this.isConnected = false;
      });

      this.client.on('close', () => {
        this.isConnected = false;
      });

      await this.client.connect();
    } catch (err) {
      this.isConnected = false;
      this.logger.warn(
        `Redis unavailable at startup (${(err as Error).message}); falling back to in-memory lock mode`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
    }
  }

  async ping(): Promise<boolean> {
    if (!this.client || !this.isConnected) return false;
    try {
      const res = await this.client.ping();
      return res === 'PONG';
    } catch {
      return false;
    }
  }

  async get(key: string): Promise<string | null> {
    if (!this.client || !this.isConnected) return null;
    try {
      return await this.client.get(key);
    } catch (err) {
      this.logger.warn(`Redis GET failed for ${key}: ${(err as Error).message}`);
      return null;
    }
  }

  async set(key: string, value: string, ttlSec?: number): Promise<void> {
    if (!this.client || !this.isConnected) return;
    try {
      if (ttlSec && ttlSec > 0) {
        await this.client.set(key, value, 'EX', ttlSec);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      this.logger.warn(`Redis SET failed for ${key}: ${(err as Error).message}`);
    }
  }

  async incrWithTtl(key: string, ttlSec: number): Promise<number | null> {
    if (!this.client || !this.isConnected) return null;
    try {
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, ttlSec);
      }
      return count;
    } catch (err) {
      this.logger.warn(`Redis INCR failed for ${key}: ${(err as Error).message}`);
      return null;
    }
  }

  /**
   * Acquires an exclusive short-lived lock for atomic operations (e.g. order claim).
   * Returns a lock token if acquired, or null if currently held by another caller.
   */
  async acquireLock(key: string, ttlMs = 5000): Promise<string | null> {
    const token = crypto.randomUUID();

    if (this.client && this.isConnected) {
      try {
        const res = await this.client.set(key, token, 'PX', ttlMs, 'NX');
        return res === 'OK' ? token : null;
      } catch (err) {
        this.logger.warn(
          `Redis lock acquire failed (${(err as Error).message}), using local fallback`,
        );
      }
    }

    const now = Date.now();
    const existing = this.fallbackLocks.get(key);
    if (existing && existing.expiresAt > now) {
      return null;
    }
    this.fallbackLocks.set(key, { token, expiresAt: now + ttlMs });
    return token;
  }

  async releaseLock(key: string, token: string): Promise<void> {
    if (this.client && this.isConnected) {
      try {
        const luaScript = `
          if redis.call("get", KEYS[1]) == ARGV[1] then
            return redis.call("del", KEYS[1])
          else
            return 0
          end
        `;
        await this.client.eval(luaScript, 1, key, token);
        return;
      } catch (err) {
        this.logger.warn(`Redis lock release failed: ${(err as Error).message}`);
      }
    }

    const existing = this.fallbackLocks.get(key);
    if (existing?.token === token) {
      this.fallbackLocks.delete(key);
    }
  }
}
