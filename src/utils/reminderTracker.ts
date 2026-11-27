
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const TRACKER_PATH = path.join(
  process.cwd(),
  "data",
  "sentReminders.json"
);

// Generate a unique key for each appointment schedule.
export function createReminderKey(
  appointmentId: string,
  appointmentDate: string,
  appointmentTime: string
): string {
  return `${appointmentId}|${appointmentDate}|${appointmentTime}`;
}

// Retrieve previously sent reminder keys.
export function getSentReminders(
  filePath = TRACKER_PATH
): string[] {
  let content: string;

  try {
    content = fs.readFileSync(filePath, "utf8");
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return [];
    }

    throw error;
  }

  const records: unknown = JSON.parse(content);

  if (
    !Array.isArray(records) ||
    !records.every(item => typeof item === "string")
  ) {
    throw new Error("Invalid reminder tracking data.");
  }

  return records;
}

// Check whether a reminder has already been sent.
export function isReminderSent(
  reminderKey: string,
  filePath = TRACKER_PATH
): boolean {
  return getSentReminders(filePath).includes(reminderKey);
}

// Record a successfully sent reminder.
export function markReminderSent(
  reminderKey: string,
  filePath = TRACKER_PATH
): void {
  const reminders = getSentReminders(filePath);

  if (reminders.includes(reminderKey)) {
    return;
  }

  reminders.push(reminderKey);

  fs.mkdirSync(path.dirname(filePath), {
    recursive: true
  });

  const temporaryPath =
    `${filePath}.${randomUUID()}.tmp`;

  fs.writeFileSync(
    temporaryPath,
    JSON.stringify(reminders, null, 2),
    "utf8"
  );

  fs.renameSync(temporaryPath, filePath);
}
