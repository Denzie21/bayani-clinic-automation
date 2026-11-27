
import express, {
  type Request,
  type Response
} from "express";

import { randomUUID } from "node:crypto";

const app = express();

app.use(express.json());

interface SMSMessage {
  messageId: string;
  phoneNumber: string;
  message: string;
  status: "queued" | "delivered";
  createdAt: string;
}

interface SMSReply {
  replyId: string;
  phoneNumber: string;
  message: string;
  receivedAt: string;
}

const outgoingMessages: SMSMessage[] = [];
const incomingReplies: SMSReply[] = [];

// SEND SMS
app.post(
  "/api/sms/send",
  (req: Request, res: Response) => {

    const { phoneNumber, message } = req.body;

    if (
      typeof phoneNumber !== "string" ||
      !/^\+639\d{9}$/.test(phoneNumber) ||
      typeof message !== "string" ||
      message.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid phone number and SMS message are required"
      });
    }

    const sms: SMSMessage = {
      messageId: randomUUID(),
      phoneNumber,
      message,
      status: "delivered",
      createdAt: new Date().toISOString()
    };

    outgoingMessages.push(sms);

    return res.status(201).json({
      success: true,
      message: "SMS sent successfully",
      data: sms
    });
  }
);

// VIEW OUTGOING SMS
app.get(
  "/api/sms/messages",
  (_req: Request, res: Response) => {

    return res.json({
      success: true,
      total: outgoingMessages.length,
      data: outgoingMessages
    });
  }
);

// SIMULATE PATIENT REPLY
app.post(
  "/api/sms/replies",
  (req: Request, res: Response) => {

    const { phoneNumber, message } = req.body;

    if (
      typeof phoneNumber !== "string" ||
      !/^\+639\d{9}$/.test(phoneNumber) ||
      typeof message !== "string" ||
      message.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid phone number and reply are required"
      });
    }

    const reply: SMSReply = {
      replyId: randomUUID(),
      phoneNumber,
      message: message.trim(),
      receivedAt: new Date().toISOString()
    };

    incomingReplies.push(reply);

    return res.status(201).json({
      success: true,
      message: "Patient reply received",
      data: reply
    });
  }
);

// VIEW INCOMING REPLIES
app.get(
  "/api/sms/replies",
  (_req: Request, res: Response) => {

    return res.json({
      success: true,
      total: incomingReplies.length,
      data: incomingReplies
    });
  }
);

const PORT = 5001;

app.listen(PORT, () => {
  console.log("====================================");
  console.log(" BAYANI CLINIC - MOCK SMS API");
  console.log("====================================");
  console.log(`SMS API running on port ${PORT}`);
});
