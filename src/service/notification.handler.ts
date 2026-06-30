import { Request, Response } from "express";
import { sendPushNotification } from "../lib/firebase.js";
import { db } from "../server.js";
import { setUserUnreadStatus } from "../lib/redis.js";
import cuid from "cuid";
import logger from "../middleware/logger.js";

export const onMessage = async (req: Request, res: Response) => {
    try {

        logger.debug('Recieved Pub Sub Notification...')

        // 1. Validate the incoming envelope format from GCP Pub/Sub
        if (!req.body.message) {
            res.status(400).send("Bad Request: Missing Pub/Sub message envelope");
            return;
        }

        // 2. Decode the base64 payload data sent by Google
        const rawData = Buffer.from(req.body.message.data, "base64").toString("utf-8");
        const messagePayload = JSON.parse(rawData);

        logger.debug(`Message payload ==> `, messagePayload)
        const { user_id, type, title, body, payload } = messagePayload;

        if (!user_id || !title || !body) {
            console.error("Invalid schema attributes. Dropping message.");
            res.status(200).send(); // 200 tells GCP to discard it and not retry
            return;
        }

        // 3. Run your processing logic (DB writes, Redis, Firebase updates)
        const user = await db.user.findUnique({
            where: { id: user_id },
            select: { fcm_token: true },
        });

        if (user?.fcm_token) {
            await sendPushNotification(user.fcm_token, title, body, payload);
        }

        await db.notification.create({
            data: { id: cuid(), type: type || "SYSTEM", title, body, payload: payload || {}, User: { connect: { id: user_id } } }
        });

        await setUserUnreadStatus(user_id, true);

        // 4. Return 200 OK to acknowledge successful processing
        res.status(200).send("Notification Processed Successfully");
    } catch (error) {
        console.error("Temporary internal failure processing push notification:", error);
        // Returning a non-200 tells GCP Pub/Sub to back off and try again later
        res.status(500).send("Internal Server Error. Retry event.");
    }
};