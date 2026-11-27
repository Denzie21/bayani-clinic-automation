
import fs from "node:fs";
import path from "node:path";

const processedRepliesPath = path.join(
  process.cwd(),
  "data",
  "processedReplies.json"
);

export function getProcessedReplies(): string[] {
  if (!fs.existsSync(processedRepliesPath)) {
    fs.writeFileSync(processedRepliesPath, "[]", "utf8");
    return [];
  }

  const content = fs
    .readFileSync(processedRepliesPath, "utf8")
    .trim();

  if (!content) {
    fs.writeFileSync(processedRepliesPath, "[]", "utf8");
    return [];
  }

  const parsed: unknown = JSON.parse(content);

  if (
    !Array.isArray(parsed) ||
    !parsed.every((id) => typeof id === "string")
  ) {
    throw new Error(
      "processedReplies.json must contain an array of reply IDs."
    );
  }

  return parsed;
}

export function isReplyProcessed(replyId: string): boolean {
  return getProcessedReplies().includes(replyId);
}

export function markReplyProcessed(replyId: string): void {
  const processedReplies = getProcessedReplies();

  if (!processedReplies.includes(replyId)) {
    processedReplies.push(replyId);

    fs.writeFileSync(
      processedRepliesPath,
      JSON.stringify(processedReplies, null, 2),
      "utf8"
    );
  }
}
