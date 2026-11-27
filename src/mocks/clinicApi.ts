
import express, {
  type Request,
  type Response
} from "express";

import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";
import { z } from "zod";

import {
  appointmentSchema,
  type Appointment
} from "../utils/appointmentSchema";

const app = express();

app.use(express.json());

// Load sample appointments from CSV
const schedulePath = path.join(
  process.cwd(),
  "data",
  "schedule_2026-11-03.csv"
);

if (!fs.existsSync(schedulePath)) {
  throw new Error("Appointment schedule CSV not found");
}

const csvContent = fs.readFileSync(schedulePath, "utf8");

const records = parse(csvContent, {
  columns: true,
  skip_empty_lines: true,
  trim: true,
  bom: true
}) as Record<string, string>[];

const appointments: Appointment[] = records.map((record) => {
  return appointmentSchema.parse(record);
});


// Validate appointment updates
const updateSchema = z.object({
  status: z.enum([
    "scheduled",
    "confirmed",
    "cancelled",
    "reschedule_requested",
    "rescheduled"
  ]),

  appointment_date: z.string().optional(),

  appointment_time: z.string().optional()
}).superRefine((data, context) => {
  if (data.status === "rescheduled") {
    if (!data.appointment_date || !data.appointment_time) {
      context.addIssue({
        code: "custom",
        message: "A new appointment date and time are required"
      });
    }
  }

  if (data.status !== "rescheduled") {
    if (data.appointment_date || data.appointment_time) {
      context.addIssue({
        code: "custom",
        message: "Appointment date and time can only be changed when rescheduling"
      });
    }
  }
});

// GET ALL APPOINTMENTS
app.get(
  "/api/appointments",
  (_req: Request, res: Response) => {

    return res.json({
      success: true,
      total: appointments.length,
      data: appointments
    });
  }
);

// GET APPOINTMENT BY ID
app.get(
  "/api/appointments/:id",
  (req: Request, res: Response) => {

    const appointment = appointments.find(
      item => item.appointment_id === req.params.id
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    return res.json({
      success: true,
      data: appointment
    });
  }
);

// UPDATE APPOINTMENT
app.patch(
  "/api/appointments/:id",
  (req: Request, res: Response) => {

    const appointment = appointments.find(
      item => item.appointment_id === req.params.id
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const result = updateSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment update",
        errors: result.error.issues.map(issue => issue.message)
      });
    }

    const update = result.data;


    // Define permitted appointment status transitions.
    const allowedTransitions: Record<string, string[]> = {
      scheduled: [
        "confirmed",
        "cancelled",
        "reschedule_requested"
      ],
      reschedule_requested: [
        "rescheduled",
        "cancelled"
      ]
    };

    const allowedStatuses =
      allowedTransitions[appointment.status] ?? [];

    if (!allowedStatuses.includes(update.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot change appointment status from ${appointment.status} to ${update.status}`
      });
    }



    if (update.status === "rescheduled") {
      const newDate = update.appointment_date!;
      const newTime = update.appointment_time!;

      // Validate the actual calendar date.
      const parsedDate = new Date(`${newDate}T00:00:00Z`);

      const dateIsValid =
        /^\d{4}-\d{2}-\d{2}$/.test(newDate) &&
        !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === newDate;

      const timeIsValid =
        /^([01]\d|2[0-3]):[0-5]\d$/.test(newTime);

      if (!dateIsValid || !timeIsValid) {
        return res.status(400).json({
          success: false,
          message: "Invalid new appointment date or time"
        });
      }

      // Fixed appointment duration: 15 minutes.
      const APPOINTMENT_DURATION = 15 * 60 * 1000;

      const newStart = Date.parse(
        `${newDate}T${newTime}:00Z`
      );

      const newEnd = newStart + APPOINTMENT_DURATION;

      // Detect overlapping appointments for the same doctor.
      const conflictingAppointment = appointments.find(item => {
        if (
          item.appointment_id === appointment.appointment_id ||
          item.doctor_id !== appointment.doctor_id ||
          item.status === "cancelled"
        ) {
          return false;
        }

        const existingStart = Date.parse(
          `${item.appointment_date}T${item.appointment_time}:00Z`
        );

        const existingEnd =
          existingStart + APPOINTMENT_DURATION;

        return (
          newStart < existingEnd &&
          newEnd > existingStart
        );
      });

      if (conflictingAppointment) {
        return res.status(409).json({
          success: false,
          message: "The selected doctor has an overlapping appointment"
        });
      }

      appointment.appointment_date = newDate;
      appointment.appointment_time = newTime;
    }


    if (update.status) {
      appointment.status = update.status;
    }

    return res.json({
      success: true,
      message: "Appointment updated successfully",
      data: appointment
    });
  }
);

const PORT = 5002;

app.listen(PORT, () => {
  console.log("====================================");
  console.log(" BAYANI CLINIC - MOCK CLINIC API");
  console.log("====================================");
  console.log(`Clinic API running on port ${PORT}`);
  console.log(`Loaded appointments: ${appointments.length}`);
});
