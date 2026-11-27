
import {
  isReplyProcessed,
  markReplyProcessed
} from "../utils/replyTracker";

import {
  recordReplyOutcome
} from "../utils/replyProcessingLog";

import {
  getIncomingReplies
} from "../services/smsService";

import {
  getAppointments,
  updateAppointmentStatus
} from "../services/clinicService";

export type PatientReply =
  | "CONFIRM"
  | "CANCEL"
  | "RESCHEDULE";

export type ReplyResult = {
  success: boolean;
  action: PatientReply | "UNKNOWN";
  message: string;
};

export function parsePatientReply(
  message: string
): ReplyResult {
  const normalizedMessage = message.trim().toUpperCase();

  if (normalizedMessage === "CONFIRM") {
    return {
      success: true,
      action: "CONFIRM",
      message: "Patient confirmed the appointment."
    };
  }

  if (normalizedMessage === "CANCEL") {
    return {
      success: true,
      action: "CANCEL",
      message: "Patient requested appointment cancellation."
    };
  }

  if (normalizedMessage === "RESCHEDULE") {
    return {
      success: true,
      action: "RESCHEDULE",
      message: "Patient requested a new appointment schedule."
    };
  }

  return {
    success: false,
    action: "UNKNOWN",
    message: "Unsupported patient reply."
  };
}


export async function processIncomingReplies(): Promise<void> {
  try {
    const replies = await getIncomingReplies();

    console.log("\n===== PROCESSING PATIENT REPLIES =====");
    console.log(`Incoming replies: ${replies.length}`);

    // Separate valid replies from unsupported or previously processed ones.
    const validReplies: typeof replies = [];

    for (const reply of replies) {
      if (isReplyProcessed(reply.replyId)) {
        console.log("Previously processed reply skipped.");
        continue;
      }

      const parsed = parsePatientReply(reply.message);

      if (!parsed.success || parsed.action === "UNKNOWN") {
        recordReplyOutcome(
          reply.replyId,
          "ignored",
          "Unsupported SMS reply."
        );

        markReplyProcessed(reply.replyId);
        console.log("Unsupported reply recorded as ignored.");
        continue;
      }

      validReplies.push(reply);
    }

    // No Clinic API request is needed if nothing valid remains.
    if (validReplies.length === 0) {
      console.log("No valid replies require processing.");
      return;
    }

    // Fetch appointments only once for this processing cycle.
    let appointments;

    try {
      appointments = await getAppointments();
    } catch (error) {
      const reason =
        error instanceof Error
          ? error.message
          : "Unknown Clinic API error.";

      // Record the shared API failure for every valid reply.
      for (const reply of validReplies) {
        recordReplyOutcome(reply.replyId, "failed", reason);

        console.error(
          `Failed to retrieve appointments for reply ${reply.replyId}:`,
          reason
        );
      }

      return;
    }

    for (const reply of validReplies) {
      let appointmentId = "unknown";

      try {
        const matchingAppointments = appointments.filter(
          appointment =>
            appointment.phone_number === reply.phoneNumber &&
            appointment.status === "scheduled"
        );

        if (matchingAppointments.length !== 1) {
          recordReplyOutcome(
            reply.replyId,
            "needs_review",
            `Expected one eligible appointment, found ${matchingAppointments.length}.`
          );

          console.log("Reply recorded for staff review.");
          continue;
        }

        const appointment = matchingAppointments[0];
        appointmentId = appointment.appointment_id;

        const parsed = parsePatientReply(reply.message);

        const statusMap = {
          CONFIRM: "confirmed",
          CANCEL: "cancelled",
          RESCHEDULE: "reschedule_requested"
        } as const;

        const updatedAppointment = await updateAppointmentStatus(
          appointment.appointment_id,
          statusMap[parsed.action as PatientReply]
        );

        // Keep the shared appointment snapshot up to date.
        appointment.status = updatedAppointment.status;

        recordReplyOutcome(
          reply.replyId,
          "processed",
          `Appointment ${updatedAppointment.appointment_id} updated to ${updatedAppointment.status}.`
        );

        markReplyProcessed(reply.replyId);

        console.log(
          `${updatedAppointment.appointment_id}: ${updatedAppointment.status}`
        );
      } catch (error) {
        const reason =
          error instanceof Error
            ? error.message
            : "Unknown appointment processing error.";

        recordReplyOutcome(reply.replyId, "failed", reason);

        console.error(
          `Failed to process reply for appointment ${appointmentId}:`,
          reason
        );
      }
    }

    console.log("Reply processing completed.");
  } catch (error) {
    console.error("Reply processing failed:", error);
  }
}

if (require.main === module) {
  void processIncomingReplies();
}
