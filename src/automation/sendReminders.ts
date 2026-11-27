
import {
  getAppointments,
  type AppointmentRecord
} from "../services/clinicService";

import { sendSMS } from "../services/smsService";

import {
  createReminderKey,
  getSentReminders,
  markReminderSent
} from "../utils/reminderTracker";

// Get the current calendar date in the Philippines.
export function getLocalDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const year = parts.find(p => p.type === "year")?.value;
  const month = parts.find(p => p.type === "month")?.value;
  const day = parts.find(p => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

// Calculate the following calendar day.
export function getReminderDate(
  referenceDate: string
): string {
  const date = new Date(`${referenceDate}T00:00:00Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== referenceDate
  ) {
    throw new Error("Invalid reference date.");
  }

  date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
}

// Select eligible appointments.
export function getEligibleAppointments(
  appointments: AppointmentRecord[],
  targetDate: string
): AppointmentRecord[] {
  return appointments.filter(
    appointment =>
      appointment.appointment_date === targetDate &&
      appointment.status === "scheduled"
  );
}

// Generate a privacy-safe SMS reminder.
export function buildReminderMessage(
  appointment: AppointmentRecord
): string {
  return [
    "Hello! This is Bayani Family Clinic.",
    `Reminder: Your appointment is on ${appointment.appointment_date} at ${appointment.appointment_time}.`,
    "Reply CONFIRM to confirm, CANCEL to cancel, or RESCHEDULE to request a new schedule."
  ].join(" ");
}

// Preview the reminder automation.
export async function previewReminders(
  referenceDate: string
): Promise<void> {
  const targetDate = getReminderDate(referenceDate);

  console.log("\n===== APPOINTMENT REMINDER AUTOMATION =====");
  console.log(`Reference date: ${referenceDate}`);
  console.log(`Target appointment date: ${targetDate}`);

  const appointments = await getAppointments();

  const eligibleAppointments = getEligibleAppointments(
    appointments,
    targetDate
  );

  console.log(`Total appointments: ${appointments.length}`);
  console.log(`Eligible appointments: ${eligibleAppointments.length}`);

  if (eligibleAppointments.length === 0) {
    console.log("No eligible appointments found.");
    return;
  }

  console.log("\n===== SAMPLE SMS REMINDER =====");

  console.log(
    buildReminderMessage(eligibleAppointments[0])
  );

  console.log("\nPreview completed. No SMS messages sent.");
}


export async function sendReminders(
  referenceDate: string
): Promise<void> {
  const targetDate = getReminderDate(referenceDate);

  console.log("\n===== SENDING APPOINTMENT REMINDERS =====");
  console.log(`Reference date: ${referenceDate}`);
  console.log(`Target date: ${targetDate}`);

  const appointments = await getAppointments();

  const eligibleAppointments = getEligibleAppointments(
    appointments,
    targetDate
  );

  const sentReminders = new Set(getSentReminders());

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  console.log(
    `Eligible appointments: ${eligibleAppointments.length}`
  );

  for (const appointment of eligibleAppointments) {
    const reminderKey = createReminderKey(
      appointment.appointment_id,
      appointment.appointment_date,
      appointment.appointment_time
    );

    // Prevent duplicate reminders.
    if (sentReminders.has(reminderKey)) {
      skipped++;
      continue;
    }

    // Send the privacy-safe reminder.
    try {
      await sendSMS(
        appointment.phone_number,
        buildReminderMessage(appointment)
      );
    } catch {
      failed++;

      console.error(
        `${appointment.appointment_id}: SMS request failed.`
      );

      continue;
    }

    // Record successful acceptance by the mock SMS API.
    try {
      markReminderSent(reminderKey);
      sentReminders.add(reminderKey);
    } catch {
      throw new Error(
        "Reminder accepted, but tracking failed. Review the SMS history before running again."
      );
    }

    sent++;

    console.log(
      `${appointment.appointment_id}: Reminder sent.`
    );
  }

  console.log("\n===== REMINDER SUMMARY =====");
  console.log(`Eligible: ${eligibleAppointments.length}`);
  console.log(`Sent: ${sent}`);
  console.log(`Skipped: ${skipped}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  }

  console.log("Reminder processing completed.");
}


if (require.main === module) {
  const args = process.argv.slice(2);

  const shouldSend = args.includes("--send");

  const dateArgs = args.filter(
    argument => argument !== "--send"
  );

  if (dateArgs.length > 1) {
    console.error(
      "Usage: sendReminders [YYYY-MM-DD] [--send]"
    );

    process.exitCode = 1;
  } else {
    const referenceDate =
      dateArgs[0] ?? getLocalDate();

    const operation = shouldSend
      ? sendReminders(referenceDate)
      : previewReminders(referenceDate);

    operation.catch((error: unknown) => {
      console.error(
        "Reminder automation failed:",
        error instanceof Error && !("isAxiosError" in error)
          ? error.message
          : "Check API connectivity."
      );

      process.exitCode = 1;
    });
  }
}

