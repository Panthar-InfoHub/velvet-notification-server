import { Router } from "express";
import { onMessage } from "../service/notification.handler.js";

export const notification_router = Router();

notification_router.post("/", onMessage);