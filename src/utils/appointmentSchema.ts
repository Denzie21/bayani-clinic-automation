
import { z } from "zod";

export const appointmentSchema = z.object({
  appointment_id: z.string().min(1, "Appointment ID is required"),

  patient_name: z.string().min(2, "Patient name is required"),

  phone_number: z.string().regex(
    /^\+639\d{9}$/,
    "Invalid Philippine mobile number"
  ),

  doctor_id: z.enum([
    "DOC001",
    "DOC002",
    "DOC003",
    "DOC004",
    "DOC005",
    "DOC006"
  ]),

  appointment_date: z.string().refine((date) => {
    const parsed = new Date(`${date}T00:00:00Z`);

    return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === date;
  }, "Invalid appointment date"),

  appointment_time: z.string().regex(
    /^([01]\d|2[0-3]):[0-5]\d$/,
    "Invalid appointment time"
  ),

  status: z.enum([
    "scheduled",
    "confirmed",
    "cancelled",
    "reschedule_requested",
    "rescheduled"
  ])


});

export type Appointment = z.infer<typeof appointmentSchema>;
