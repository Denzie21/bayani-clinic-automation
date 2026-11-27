
import axios from "axios";
import { rescheduleAppointment } from "../services/clinicService";

async function approveReschedule(): Promise<void> {
  const [appointmentId, newDate, newTime] =
    process.argv.slice(2);

  console.log("\n===== STAFF RESCHEDULE APPROVAL =====");

  if (!appointmentId || !newDate || !newTime) {
    console.error(
      "Usage: approveReschedule <appointmentId> <date> <time>"
    );

    process.exitCode = 1;
    return;
  }

  try {
    const appointment = await rescheduleAppointment(
      appointmentId,
      newDate,
      newTime
    );

    console.log("Reschedule approved successfully.");
    console.log(`Appointment ID: ${appointment.appointment_id}`);
    console.log(`Doctor ID: ${appointment.doctor_id}`);
    console.log(`New date: ${appointment.appointment_date}`);
    console.log(`New time: ${appointment.appointment_time}`);
    console.log(`Status: ${appointment.status}`);

  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Approval failed:",
        error.response?.data?.message ?? error.message
      );
    } else {
      console.error("An unexpected error occurred.");
    }

    process.exitCode = 1;
  }
}

if (require.main === module) {
  void approveReschedule();
}
