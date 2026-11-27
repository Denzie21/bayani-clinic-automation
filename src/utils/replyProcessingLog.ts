
import fs from "node:fs";
import path from "node:path";

export type ReplyProcessingStatus =
  | "processed"
  | "ignored"
  | "needs_review"
  | "failed";

export interface ReplyProcessingRecord {
  replyId: string;
  status: ReplyProcessingStatus;
  reason: string;
  recordedAt: string;
}

const logFilePath = path.join(
  process.cwd(),
  "data",
  "replyProcessingLog.json"
);

export function getReplyProcessingLog(): ReplyProcessingRecord[] {
  if (!fs.existsSync(logFilePath)) {
    fs.writeFileSync(logFilePath, "[]", "utf8");
    return [];
  }

  const content = fs.readFileSync(logFilePath, "utf8").trim();

  if (!content) {
    fs.writeFileSync(logFilePath, "[]", "utf8");
    return [];
  }

  const parsed: unknown = JSON.parse(content);

  if (!Array.isArray(parsed)) {
    throw new Error(
      "replyProcessingLog.json must contain a JSON array."
    );
  }

  return parsed as ReplyProcessingRecord[];
}

export function recordReplyOutcome(
  replyId: string,
  status: ReplyProcessingStatus,
  reason: string
): void {
  const records = getReplyProcessingLog();

  const newRecord: ReplyProcessingRecord = {
    replyId,
    status,
    reason,
    recordedAt: new Date().toISOString()
  };

  const existingIndex = records.findIndex(
    record => record.replyId === replyId
  );

  if (existingIndex >= 0) {
    records[existingIndex] = newRecord;
  } else {
    records.push(newRecord);
  }

  fs.writeFileSync(
    logFilePath,
    JSON.stringify(records, null, 2),
    "utf8"
  );
}
