import admin, { App, cert } from "firebase-admin";
import dotenv from "dotenv";
import { getMessaging, Message } from "firebase-admin/messaging";

dotenv.config();

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
let privateKey = process.env.FIREBASE_PRIVATE_KEY;

let firebaseApp: App | null = null;

if (projectId && clientEmail && privateKey) {
  // Replace escaped newlines if passed in raw format in process.env
  privateKey = privateKey.replace(/\\n/g, "\n");
  
  try {
    firebaseApp = admin.initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      })
    });
    console.log("Firebase Admin SDK initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize Firebase Admin SDK:", error);
  }
} else {
  console.warn("Firebase credentials missing from env. Firebase push notifications will be mocked.");
}

/**
 * Sends a push notification to FCM. Falls back to mocking if Firebase is not configured.
 * 
 * @param fcmToken Target device FCM token
 * @param title Notification Title
 * @param body Notification Body
 * @param payload Custom JSON data attributes (must be flat key-value strings)
 */
export async function sendPushNotification(
  fcmToken: string,
  title: string,
  body: string,
  payload?: any
): Promise<boolean> {
  if (!firebaseApp) {
    console.log(`[FCM Mock] Push Notification sent to token: ${fcmToken}`);
    console.log(`[FCM Mock] Title: ${title} | Body: ${body}`);
    if (payload) {
      console.log(`[FCM Mock] Custom Payload:`, payload);
    }
    return true;
  }

  try {
    // Firebase Data object can only hold flat string keys & values
    const stringifiedData: { [key: string]: string } = {};
    if (payload) {
      Object.keys(payload).forEach((key) => {
        stringifiedData[key] = String(payload[key]);
      });
    }

    const message: Message = {
      fid: fcmToken,
      notification: {
        title,
        body,
      },
      data: stringifiedData,
    };

    const response = await getMessaging(firebaseApp).send(message);
    console.log("FCM Push Notification sent successfully. Message ID:", response);
    return true;
  } catch (error) {
    console.error("Error sending FCM Push Notification:", error);
    return false;
  }
}
