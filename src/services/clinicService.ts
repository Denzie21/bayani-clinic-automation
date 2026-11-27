
import axios from "axios";

const CLINIC_API_URL = "http://localhost:5002";

export interface AppointmentRecord {
  appointment_id: string;
  patient_name: string;
  phone_number: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  status:
  | "scheduled"
  | "confirmed"
  | "cancelled"
  | "reschedule_requested"
  | "rescheduled";
}

export async function getAppointments(): Promise<AppointmentRecord[]> {
  const response = await axios.get(
    `${CLINIC_API_URL}/api/appointments`
  );

  return response.data.data as AppointmentRecord[];
}

export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentRecord["status"]
): Promise<AppointmentRecord> {
  const response = await axios.patch(
    `${CLINIC_API_URL}/api/appointments/${appointmentId}`,
    { status }
  );

  return response.data.data as AppointmentRecord;
}


export async function rescheduleAppointment(
  appointmentId: string,
  newDate: string,
  newTime: string
): Promise<AppointmentRecord> {
  const response = await axios.patch(
    `${CLINIC_API_URL}/api/appointments/${appointmentId}`,
    {
      status: "rescheduled",
      appointment_date: newDate,
      appointment_time: newTime
    }
  );

  return response.data.data as AppointmentRecord;
}

