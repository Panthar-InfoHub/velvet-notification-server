import { createClient, RedisClientType } from "redis";
import dotenv from "dotenv";
import logger from "../middleware/logger.js";

dotenv.config();

const redisHost = process.env.REDIS_HOST || "localhost";
const redisPort = process.env.REDIS_PORT || "6379";
const redisUsername = process.env.REDIS_USERNAME || "";
const redisPass = process.env.REDIS_PASS || "";
const redisType = process.env.REDIS_TYPE || "redis";

let redisUrl = "";
if (redisUsername && redisPass) {
    redisUrl = `${redisType}://${redisUsername}:${redisPass}@${redisHost}:${redisPort}`;
} else {
    redisUrl = `${redisType}://${redisHost}:${redisPort}`;
}

const redis: RedisClientType = createClient({
    url: redisUrl,
    socket: {
        connectTimeout: 10000,
        reconnectStrategy: (retries) => Math.min(retries * 100, 3000)
    }
});

redis.on("error", (err) => logger.error("Redis Client Error:", err));
redis.on("connect", () => logger.debug("Redis Connecting..."));
redis.on("ready", () => logger.info("Redis Connected & Ready in Notification Service!!!"));

await redis.connect();

/**
 * Sets the unread notification status in Redis for a specific user to O(1) verify status.
 * @param userId The User ID
 * @param hasUnread Boolean flag
 */
export async function setUserUnreadStatus(userId: string, hasUnread: boolean): Promise<void> {
    const key = `${process.env.ENVIRONMENT}:user:noti:unread:${userId}`;
    await redis.set(key, String(hasUnread), {
        EX: 86400 // Expire in 24 hours
    });
}

export { redis };
