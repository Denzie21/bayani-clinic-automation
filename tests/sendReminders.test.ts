
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach
} from "vitest";

import type {
  AppointmentRecord
} from "../src/services/clinicService";

const mocks = vi.hoisted(() => ({
  getAppointments: vi.fn(),
  sendSMS: vi.fn(),
  getSentReminders: vi.fn(),
  markReminderSent: vi.fn()
}));

vi.mock("../src/services/clinicService", () => ({
  getAppointments: mocks.getAppointments
}));

vi.mock("../src/services/smsService", () => ({
  sendSMS: mocks.sendSMS
}));

vi.mock("../src/utils/reminderTracker", () => ({
  createReminderKey: (
    id: string,
    date: string,
    time: string
  ) => `${id}|${date}|${time}`,

  getSentReminders: mocks.getSentReminders,
  markReminderSent: mocks.markReminderSent
}));

import {
  getReminderDate,
  getEligibleAppointments,
  buildReminderMessage,
  sendReminders
} from "../src/automation/sendReminders";

const appointment: AppointmentRecord = {
  appointment_id: "APT001",
  patient_name: "Test Patient",
  phone_number: "+639000000001",
  doctor_id: "DOC001",
  appointment_date: "2026-11-03",
  appointment_time: "08:00",
  status: "scheduled"
};

describe("Appointment reminder automation", () => {
  let previousExitCode: typeof process.exitCode;

  beforeEach(() => {
    vi.resetAllMocks();

    previousExitCode = process.exitCode;
    process.exitCode = undefined;

    mocks.getAppointments.mockResolvedValue([
      appointment
    ]);

    mocks.getSentReminders.mockReturnValue([]);
    mocks.sendSMS.mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.exitCode = previousExitCode;
  });

  it("should calculate the following day", () => {
    expect(getReminderDate("2026-11-02"))
      .toBe("2026-11-03");

    expect(getReminderDate("2026-12-31"))
      .toBe("2027-01-01");
  });

  it("should reject an invalid calendar date", () => {
    expect(() => getReminderDate("2026-02-30"))
      .toThrow("Invalid reference date");
  });

  it("should select only eligible appointments", () => {
    const appointments: AppointmentRecord[] = [
      appointment,
      {
        ...appointment,
        appointment_id: "APT002",
        status: "cancelled"
      },
      {
        ...appointment,
        appointment_id: "APT003",
        status: "confirmed"
      },
      {
        ...appointment,
        appointment_id: "APT004",
        appointment_date: "2026-11-04"
      }
    ];

    const result = getEligibleAppointments(
      appointments,
      "2026-11-03"
    );

    expect(result).toHaveLength(1);

    expect(result[0].appointment_id)
      .toBe("APT001");
  });

  it("should generate a privacy-safe reminder", () => {
    const message = buildReminderMessage(
      appointment
    );

    expect(message).toContain("Bayani Family Clinic");
    expect(message).toContain("2026-11-03");
    expect(message).toContain("08:00");
    expect(message).toContain("CONFIRM");
    expect(message).toContain("CANCEL");
    expect(message).toContain("RESCHEDULE");

    expect(message).not.toContain(
      appointment.patient_name
    );

    expect(message).not.toContain(
      appointment.phone_number
    );
  });

  it("should send and track an eligible reminder", async () => {
    await sendReminders("2026-11-02");

    expect(mocks.sendSMS).toHaveBeenCalledTimes(1);

    expect(mocks.sendSMS).toHaveBeenCalledWith(
      appointment.phone_number,
      buildReminderMessage(appointment)
    );

    expect(mocks.markReminderSent)
      .toHaveBeenCalledWith(
        "APT001|2026-11-03|08:00"
      );
  });

  it("should skip a previously sent reminder", async () => {
    mocks.getSentReminders.mockReturnValue([
      "APT001|2026-11-03|08:00"
    ]);

    await sendReminders("2026-11-02");

    expect(mocks.sendSMS).not.toHaveBeenCalled();

    expect(mocks.markReminderSent)
      .not.toHaveBeenCalled();
  });

  it("should not track a failed SMS request", async () => {
    mocks.sendSMS.mockRejectedValue(
      new Error("SMS API unavailable")
    );

    await sendReminders("2026-11-02");

    expect(mocks.markReminderSent)
      .not.toHaveBeenCalled();

    expect(process.exitCode).toBe(1);
  });

  it("should continue when one SMS request fails", async () => {
    const secondAppointment: AppointmentRecord = {
      ...appointment,
      appointment_id: "APT002",
      phone_number: "+639000000002",
      appointment_time: "08:15"
    };

    mocks.getAppointments.mockResolvedValue([
      appointment,
      secondAppointment
    ]);

    mocks.sendSMS
      .mockRejectedValueOnce(
        new Error("SMS request failed")
      )
      .mockResolvedValueOnce(undefined);

    await sendReminders("2026-11-02");

    expect(mocks.sendSMS)
      .toHaveBeenCalledTimes(2);

    expect(mocks.markReminderSent)
      .toHaveBeenCalledTimes(1);

    expect(mocks.markReminderSent)
      .toHaveBeenCalledWith(
        "APT002|2026-11-03|08:15"
      );
  });

  it("should stop when reminder tracking fails", async () => {
    mocks.markReminderSent.mockImplementation(() => {
      throw new Error("Tracking unavailable");
    });

    await expect(
      sendReminders("2026-11-02")
    ).rejects.toThrow("tracking failed");
  });
});
