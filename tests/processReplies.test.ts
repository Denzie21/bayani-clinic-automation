
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from "vitest";

const mocks = vi.hoisted(() => ({
  getIncomingReplies: vi.fn(),
  getAppointments: vi.fn(),
  updateAppointmentStatus: vi.fn(),
  isReplyProcessed: vi.fn(),
  markReplyProcessed: vi.fn(),
  recordReplyOutcome: vi.fn()
}));

vi.mock("../src/services/smsService", () => ({
  getIncomingReplies: mocks.getIncomingReplies
}));

vi.mock("../src/services/clinicService", () => ({
  getAppointments: mocks.getAppointments,
  updateAppointmentStatus: mocks.updateAppointmentStatus
}));

vi.mock("../src/utils/replyTracker", () => ({
  isReplyProcessed: mocks.isReplyProcessed,
  markReplyProcessed: mocks.markReplyProcessed
}));

vi.mock("../src/utils/replyProcessingLog", () => ({
  recordReplyOutcome: mocks.recordReplyOutcome
}));

import { processIncomingReplies } from "../src/automation/processReplies";

describe("processIncomingReplies", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.isReplyProcessed.mockReturnValue(false);
  });

  // TEST 1: CONFIRM
  it("should confirm an appointment after receiving CONFIRM", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-001",
        phoneNumber: "+639123456789",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    mocks.getAppointments.mockResolvedValue([
      {
        appointment_id: "APT001",
        patient_name: "Alex Santos",
        phone_number: "+639123456789",
        doctor_id: "DOC001",
        appointment_date: "2026-11-27",
        appointment_time: "08:00",
        status: "scheduled"
      }
    ]);

    mocks.updateAppointmentStatus.mockResolvedValue({
      appointment_id: "APT001",
      patient_name: "Alex Santos",
      phone_number: "+639123456789",
      doctor_id: "DOC001",
      appointment_date: "2026-11-27",
      appointment_time: "08:00",
      status: "confirmed"
    });

    await processIncomingReplies();

    expect(mocks.getIncomingReplies).toHaveBeenCalledOnce();

    expect(mocks.updateAppointmentStatus).toHaveBeenCalledWith(
      "APT001",
      "confirmed"
    );

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-001",
      "processed",
      "Appointment APT001 updated to confirmed."
    );

    expect(mocks.markReplyProcessed).toHaveBeenCalledWith("reply-001");
  });

  // TEST 2: CANCEL
  it("should cancel an appointment after receiving CANCEL", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-002",
        phoneNumber: "+639123456789",
        message: "CANCEL",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    mocks.getAppointments.mockResolvedValue([
      {
        appointment_id: "APT002",
        patient_name: "Maria Santos",
        phone_number: "+639123456789",
        doctor_id: "DOC001",
        appointment_date: "2026-11-27",
        appointment_time: "08:15",
        status: "scheduled"
      }
    ]);

    mocks.updateAppointmentStatus.mockResolvedValue({
      appointment_id: "APT002",
      patient_name: "Maria Santos",
      phone_number: "+639123456789",
      doctor_id: "DOC001",
      appointment_date: "2026-11-27",
      appointment_time: "08:15",
      status: "cancelled"
    });

    await processIncomingReplies();

    expect(mocks.updateAppointmentStatus).toHaveBeenCalledWith(
      "APT002",
      "cancelled"
    );

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-002",
      "processed",
      "Appointment APT002 updated to cancelled."
    );

    expect(mocks.markReplyProcessed).toHaveBeenCalledWith("reply-002");
  });


  // TEST 3: RESCHEDULE
  it("should record a reschedule request without changing the appointment schedule", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-003",
        phoneNumber: "+639123456789",
        message: "RESCHEDULE",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    mocks.getAppointments.mockResolvedValue([
      {
        appointment_id: "APT003",
        patient_name: "Juan Dela Cruz",
        phone_number: "+639123456789",
        doctor_id: "DOC002",
        appointment_date: "2026-11-27",
        appointment_time: "09:00",
        status: "scheduled"
      }
    ]);

    mocks.updateAppointmentStatus.mockResolvedValue({
      appointment_id: "APT003",
      patient_name: "Juan Dela Cruz",
      phone_number: "+639123456789",
      doctor_id: "DOC002",
      appointment_date: "2026-11-27",
      appointment_time: "09:00",
      status: "reschedule_requested"
    });

    await processIncomingReplies();

    expect(mocks.updateAppointmentStatus).toHaveBeenCalledWith(
      "APT003",
      "reschedule_requested"
    );

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-003",
      "processed",
      "Appointment APT003 updated to reschedule_requested."
    );

    expect(mocks.markReplyProcessed).toHaveBeenCalledWith("reply-003");

    const updatedAppointment =
      await mocks.updateAppointmentStatus.mock.results[0].value;

    expect(updatedAppointment.appointment_date).toBe("2026-11-27");
    expect(updatedAppointment.appointment_time).toBe("09:00");
  });


  // TEST 4: UNSUPPORTED REPLY
  it("should ignore unsupported patient replies", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-004",
        phoneNumber: "+639123456789",
        message: "HELLO",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    await processIncomingReplies();

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-004",
      "ignored",
      "Unsupported SMS reply."
    );

    expect(mocks.markReplyProcessed).toHaveBeenCalledWith("reply-004");

    expect(mocks.updateAppointmentStatus).not.toHaveBeenCalled();
  });


  // TEST 5: DUPLICATE REPLY PROTECTION
  it("should skip previously processed replies", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-005",
        phoneNumber: "+639123456789",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    // Simulate a reply that was already processed.
    mocks.isReplyProcessed.mockReturnValue(true);

    await processIncomingReplies();

    expect(mocks.isReplyProcessed).toHaveBeenCalledWith("reply-005");

    expect(mocks.getAppointments).not.toHaveBeenCalled();

    expect(mocks.updateAppointmentStatus).not.toHaveBeenCalled();

    expect(mocks.recordReplyOutcome).not.toHaveBeenCalled();
  });


  // TEST 6: NO MATCHING APPOINTMENT
  it("should flag replies for staff review when no matching appointment exists", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-006",
        phoneNumber: "+639123456789",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    // No eligible appointments found.
    mocks.getAppointments.mockResolvedValue([]);

    await processIncomingReplies();

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-006",
      "needs_review",
      "Expected one eligible appointment, found 0."
    );

    expect(mocks.updateAppointmentStatus).not.toHaveBeenCalled();

    expect(mocks.markReplyProcessed).not.toHaveBeenCalled();
  });


  // TEST 7: MULTIPLE MATCHING APPOINTMENTS
  it("should flag replies for staff review when multiple appointments match", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-007",
        phoneNumber: "+639123456789",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    mocks.getAppointments.mockResolvedValue([
      {
        appointment_id: "APT007",
        patient_name: "Alex Santos",
        phone_number: "+639123456789",
        doctor_id: "DOC001",
        appointment_date: "2026-11-27",
        appointment_time: "08:00",
        status: "scheduled"
      },
      {
        appointment_id: "APT008",
        patient_name: "Alex Santos",
        phone_number: "+639123456789",
        doctor_id: "DOC002",
        appointment_date: "2026-11-28",
        appointment_time: "09:00",
        status: "scheduled"
      }
    ]);

    await processIncomingReplies();

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-007",
      "needs_review",
      "Expected one eligible appointment, found 2."
    );

    expect(mocks.updateAppointmentStatus).not.toHaveBeenCalled();

    expect(mocks.markReplyProcessed).not.toHaveBeenCalled();
  });


  // TEST 8: CLINIC API FAILURE
  it("should record a failed outcome when the Clinic API is unavailable", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-008",
        phoneNumber: "+639123456789",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      }
    ]);

    mocks.getAppointments.mockRejectedValue(
      new Error("Clinic API unavailable.")
    );

    await processIncomingReplies();

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-008",
      "failed",
      "Clinic API unavailable."
    );

    expect(mocks.updateAppointmentStatus).not.toHaveBeenCalled();

    expect(mocks.markReplyProcessed).not.toHaveBeenCalled();
  });


  // TEST 9: PROCESS MULTIPLE REPLIES
  it("should process multiple patient replies in one cycle", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-009",
        phoneNumber: "+639111111111",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      },
      {
        replyId: "reply-010",
        phoneNumber: "+639222222222",
        message: "CANCEL",
        receivedAt: "2026-11-26T10:01:00.000Z"
      },
      {
        replyId: "reply-011",
        phoneNumber: "+639333333333",
        message: "RESCHEDULE",
        receivedAt: "2026-11-26T10:02:00.000Z"
      }
    ]);


    mocks.getAppointments.mockResolvedValue([
      {
        appointment_id: "APT009",
        patient_name: "Alex Santos",
        phone_number: "+639111111111",
        doctor_id: "DOC001",
        appointment_date: "2026-11-27",
        appointment_time: "08:00",
        status: "scheduled"
      },
      {
        appointment_id: "APT010",
        patient_name: "Maria Santos",
        phone_number: "+639222222222",
        doctor_id: "DOC002",
        appointment_date: "2026-11-27",
        appointment_time: "08:15",
        status: "scheduled"
      },
      {
        appointment_id: "APT011",
        patient_name: "Juan Dela Cruz",
        phone_number: "+639333333333",
        doctor_id: "DOC003",
        appointment_date: "2026-11-27",
        appointment_time: "08:30",
        status: "scheduled"
      }
    ]);


    mocks.updateAppointmentStatus
      .mockResolvedValueOnce({
        appointment_id: "APT009",
        status: "confirmed"
      })
      .mockResolvedValueOnce({
        appointment_id: "APT010",
        status: "cancelled"
      })
      .mockResolvedValueOnce({
        appointment_id: "APT011",
        status: "reschedule_requested"
      });

    await processIncomingReplies();

    expect(mocks.updateAppointmentStatus).toHaveBeenNthCalledWith(
      1, "APT009", "confirmed"
    );

    expect(mocks.updateAppointmentStatus).toHaveBeenNthCalledWith(
      2, "APT010", "cancelled"
    );

    expect(mocks.updateAppointmentStatus).toHaveBeenNthCalledWith(
      3, "APT011", "reschedule_requested"
    );

    expect(mocks.markReplyProcessed).toHaveBeenCalledTimes(3);
    expect(mocks.getAppointments).toHaveBeenCalledTimes(1);
  });


  // TEST 10: CONTINUE PROCESSING AFTER ONE REPLY FAILS
  it("should continue processing remaining replies when one update fails", async () => {
    mocks.getIncomingReplies.mockResolvedValue([
      {
        replyId: "reply-012",
        phoneNumber: "+639111111111",
        message: "CONFIRM",
        receivedAt: "2026-11-26T10:00:00.000Z"
      },
      {
        replyId: "reply-013",
        phoneNumber: "+639222222222",
        message: "CANCEL",
        receivedAt: "2026-11-26T10:01:00.000Z"
      }
    ]);


    mocks.getAppointments.mockResolvedValue([
      {
        appointment_id: "APT012",
        patient_name: "Alex Santos",
        phone_number: "+639111111111",
        doctor_id: "DOC001",
        appointment_date: "2026-11-27",
        appointment_time: "08:00",
        status: "scheduled"
      },
      {
        appointment_id: "APT013",
        patient_name: "Maria Santos",
        phone_number: "+639222222222",
        doctor_id: "DOC002",
        appointment_date: "2026-11-27",
        appointment_time: "08:15",
        status: "scheduled"
      }
    ]);


    mocks.updateAppointmentStatus
      .mockRejectedValueOnce(new Error("Appointment update failed."))
      .mockResolvedValueOnce({
        appointment_id: "APT013",
        status: "cancelled"
      });

    await processIncomingReplies();

    expect(mocks.updateAppointmentStatus).toHaveBeenCalledTimes(2);

    expect(mocks.recordReplyOutcome).toHaveBeenCalledWith(
      "reply-012",
      "failed",
      "Appointment update failed."
    );

    expect(mocks.updateAppointmentStatus).toHaveBeenNthCalledWith(
      2,
      "APT013",
      "cancelled"
    );

    expect(mocks.markReplyProcessed).toHaveBeenCalledTimes(1);
    expect(mocks.markReplyProcessed).toHaveBeenCalledWith("reply-013");
  });


});
