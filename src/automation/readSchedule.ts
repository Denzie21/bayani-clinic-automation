
import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";

import {
  appointmentSchema,
  type Appointment
} from "../utils/appointmentSchema";

interface ValidationError {
  row: number;
  appointment_id: string;
  message: string;
}

interface ScheduleResult {
  validAppointments: Appointment[];
  errors: ValidationError[];
}

export function readSchedule(
  filePath: string
): ScheduleResult {

  if (!fs.existsSync(filePath)) {
    throw new Error(`Schedule file not found: ${filePath}`);
  }

  const csvContent = fs.readFileSync(filePath, "utf8");

  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true
  }) as Record<string, string>[];

  const validAppointments: Appointment[] = [];
  const errors: ValidationError[] = [];

  const seenIds = new Set<string>();
  const seenDoctorSlots = new Set<string>();

  records.forEach((record, index) => {

    const rowNumber = index + 2;

    const result = appointmentSchema.safeParse(record);

    if (!result.success) {
      errors.push({
        row: rowNumber,
        appointment_id: record.appointment_id || "UNKNOWN",
        message: result.error.issues
          .map(issue => issue.message)
          .join(", ")
      });

      return;
    }

    const appointment = result.data;

    if (seenIds.has(appointment.appointment_id)) {
      errors.push({
        row: rowNumber,
        appointment_id: appointment.appointment_id,
        message: "Duplicate appointment ID"
      });

      return;
    }

    const slotKey = [
      appointment.doctor_id,
      appointment.appointment_date,
      appointment.appointment_time
    ].join("_");

    if (seenDoctorSlots.has(slotKey)) {
      errors.push({
        row: rowNumber,
        appointment_id: appointment.appointment_id,
        message: "Doctor already has an appointment at this time"
      });

      return;
    }

    seenIds.add(appointment.appointment_id);
    seenDoctorSlots.add(slotKey);

    validAppointments.push(appointment);
  });

  return {
    validAppointments,
    errors
  };
}


export function runScheduleValidation(): void {
  const schedulePath = path.join(
    process.cwd(),
    "data",
    "schedule_2026-11-03.csv"
  );

  const result = readSchedule(schedulePath);

  console.log("\n====================================");
  console.log(" BAYANI CLINIC - SCHEDULE VALIDATION");
  console.log("====================================");

  console.log(
    `Total valid appointments: ${result.validAppointments.length}`
  );

  console.log(
    `Rejected appointments: ${result.errors.length}`
  );

  if (result.errors.length > 0) {
    console.log("\nValidation errors:");

    result.errors.forEach(error => {
      console.log(
        `Row ${error.row} | ${error.appointment_id}: ${error.message}`
      );
    });
  }

  console.log("\nSchedule validation completed.");
}

if (require.main === module) {
  runScheduleValidation();
}
