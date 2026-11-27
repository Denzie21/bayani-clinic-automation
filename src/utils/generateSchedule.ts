
import fs from "node:fs";
import path from "node:path";

const doctors = [
  "DOC001",
  "DOC002",
  "DOC003",
  "DOC004",
  "DOC005",
  "DOC006"
];

const firstNames = [
  "Alex", "Jamie", "Taylor", "Morgan", "Jordan",
  "Casey", "Riley", "Avery", "Cameron", "Drew",
  "Sam", "Robin", "Skyler", "Quinn", "Reese"
];

const lastNames = [
  "Santos", "Reyes", "Cruz", "Garcia", "Mendoza",
  "Torres", "Flores", "Ramos", "Castillo", "Rivera"
];

const appointments = [];

let appointmentNumber = 1;

for (const doctor of doctors) {
  for (let slot = 0; slot < 25; slot++) {

    const totalMinutes = 8 * 60 + slot * 15;

    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;

    const appointmentTime =
      `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

    const firstName =
      firstNames[(appointmentNumber - 1) % firstNames.length];

    const lastName =
      lastNames[(appointmentNumber - 1) % lastNames.length];

    appointments.push({
      appointment_id: `APT${String(appointmentNumber).padStart(3, "0")}`,
      patient_name: `${firstName} ${lastName}`,
      phone_number: `+63900000${String(appointmentNumber).padStart(4, "0")}`,
      doctor_id: doctor,
      appointment_date: "2026-11-03",
      appointment_time: appointmentTime,
      status: "scheduled"
    });

    appointmentNumber++;
  }
}

const headers = [
  "appointment_id",
  "patient_name",
  "phone_number",
  "doctor_id",
  "appointment_date",
  "appointment_time",
  "status"
];

const csvRows = [
  headers.join(","),
  ...appointments.map((appointment) =>
    headers.map((header) =>
      `"${appointment[header as keyof typeof appointment]}"`
    ).join(",")
  )
];

const outputPath = path.join(
  process.cwd(),
  "data",
  "schedule_2026-11-03.csv"
);

fs.writeFileSync(outputPath, csvRows.join("\n"), "utf8");

console.log("Appointment schedule generated!");
console.log(`Total appointments: ${appointments.length}`);
console.log(`Total doctors: ${doctors.length}`);
console.log("Appointments per doctor: 25");
console.log("Appointment interval: 15 minutes");
console.log(`Output: ${outputPath}`);
