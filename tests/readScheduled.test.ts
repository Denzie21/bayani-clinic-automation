
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it
} from "vitest";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { readSchedule } from "../src/automation/readSchedule";

describe("readSchedule", () => {
  let tempDirectory: string;
  let csvFilePath: string;

  const headers = [
    "appointment_id",
    "patient_name",
    "phone_number",
    "doctor_id",
    "appointment_date",
    "appointment_time",
    "status"
  ].join(",");

  beforeEach(() => {
    tempDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), "clinic-tests-")
    );

    csvFilePath = path.join(
      tempDirectory,
      "test-schedule.csv"
    );
  });

  afterEach(() => {
    fs.rmSync(tempDirectory, {
      recursive: true,
      force: true
    });
  });

  function writeCsv(rows: string[]): void {
    fs.writeFileSync(
      csvFilePath,
      [headers, ...rows].join("\n"),
      "utf8"
    );
  }

  const validAppointment =
    "APT001,Alex Santos,+639123456789,DOC001,2026-11-03,08:00,scheduled";

  it("should read a valid appointment", () => {
    writeCsv([validAppointment]);

    const result = readSchedule(csvFilePath);

    expect(result.validAppointments).toHaveLength(1);
    expect(result.errors).toHaveLength(0);
  });

  it("should reject an invalid phone number", () => {
    writeCsv([
      "APT001,Alex Santos,123456,DOC001,2026-11-03,08:00,scheduled"
    ]);

    const result = readSchedule(csvFilePath);

    expect(result.validAppointments).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
  });

  it("should reject an invalid appointment date", () => {
    writeCsv([
      "APT001,Alex Santos,+639123456789,DOC001,2026-02-30,08:00,scheduled"
    ]);

    const result = readSchedule(csvFilePath);

    expect(result.validAppointments).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
  });

  it("should reject an invalid appointment time", () => {
    writeCsv([
      "APT001,Alex Santos,+639123456789,DOC001,2026-11-03,25:90,scheduled"
    ]);

    const result = readSchedule(csvFilePath);

    expect(result.validAppointments).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
  });

  it("should detect duplicate appointment IDs", () => {
    writeCsv([
      validAppointment,
      "APT001,Jamie Reyes,+639123456788,DOC002,2026-11-03,08:15,scheduled"
    ]);

    const result = readSchedule(csvFilePath);

    expect(result.validAppointments).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toBe(
      "Duplicate appointment ID"
    );
  });

  it("should detect conflicting doctor time slots", () => {
    writeCsv([
      validAppointment,
      "APT002,Jamie Reyes,+639123456788,DOC001,2026-11-03,08:00,scheduled"
    ]);

    const result = readSchedule(csvFilePath);

    expect(result.validAppointments).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toBe(
      "Doctor already has an appointment at this time"
    );
  });

  it("should throw an error when the CSV file does not exist", () => {
    expect(() =>
      readSchedule(path.join(tempDirectory, "missing.csv"))
    ).toThrow("Schedule file not found");
  });
});
