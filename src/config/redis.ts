import { Redis } from "ioredis";
import { config } from "./index.js";
import { logger } from "./logger.js";

export const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  retryStrategy: (times: number): number => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on("connect", () => {
  logger.info("Redis connected successfully");
});

redis.on("error", (err: Error) => {
  logger.error("Redis connection error:", err);
});
