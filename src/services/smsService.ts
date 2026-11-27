
import axios from "axios";

const SMS_API_URL = "http://localhost:5001";

export interface IncomingSMSReply {
  replyId: string;
  phoneNumber: string;
  message: string;
  receivedAt: string;
}

export async function getIncomingReplies(): Promise<IncomingSMSReply[]> {
  const response = await axios.get(
    `${SMS_API_URL}/api/sms/replies`
  );

  return response.data.data as IncomingSMSReply[];
}


export async function sendSMS(
  phoneNumber: string,
  message: string
): Promise<void> {
  const response = await axios.post(
    `${SMS_API_URL}/api/sms/send`,
    {
      phoneNumber,
      message
    },
    {
      timeout: 10000
    }
  );

  if (response.data?.success === false) {
    throw new Error("SMS API rejected the message.");
  }
}
