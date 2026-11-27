# Bayani Family Clinic — Appointment Reminder Automation

A TypeScript and Node.js portfolio project that demonstrates day-ahead appointment reminders, simulated two-way SMS communication, and human-in-the-loop rescheduling through REST APIs.

> **Demo only:** This project uses synthetic appointment records and local mock APIs. It does not send real SMS messages, process real patient records, or provide a production-ready clinical system.

## Project overview

The project models a clinic where front-desk staff manually contact patients before appointments. The demonstration uses 150 synthetic appointments across six doctors to explore how automation can reduce repetitive reminder work and support timely confirmation, cancellation, and rescheduling.

The intended benefit is reduced manual workload and fewer missed appointments. No real-world improvement in attendance, revenue, or staff productivity has been measured.

## Key features

- CSV schedule parsing and validation using Zod, including duplicate IDs and conflicting start times.
- Day-ahead appointment filtering using the Asia/Manila calendar date by default, with an explicit reference date for reproducible historical demonstrations.
- Safe preview mode by default; sending requires the `--send` flag.
- Generic appointment reminders sent through a local mock SMS API.
- Persistent JSON reminder tracking to skip previously recorded sends during sequential reruns.
- Patient reply processing for `CONFIRM`, `CANCEL`, and `RESCHEDULE`, with unsupported or ambiguous replies handled separately.
- Staff approval CLI for rescheduling, with calendar date validation, allowed status transitions, and same-doctor overlap protection.
- Reply outcome logging, duplicate reply tracking, and handling of individual API failures.
- Automated tests with Vitest.

## Technology stack

| Technology | Purpose |
| --- | --- |
| Node.js / TypeScript | Automation logic and command-line tools |
| Express | Local mock REST APIs |
| Axios | HTTP client and API integration |
| csv-parse | CSV parsing |
| Zod | Runtime data validation |
| Vitest | Automated testing |
| JSON files | Local reminder tracking and reply outcome records |
| Git / GitHub | Version control and portfolio publication |

## Architecture

```mermaid
flowchart TD
    CSV["Synthetic CSV schedule"] --> Clinic["Mock Clinic API :5002"]
    Clinic --> Reminders["Reminder automation"]
    Reminders --> Tracker["Reminder history JSON"]
    Reminders --> SMS["Mock SMS API :5001"]
    SMS --> Replies["Simulated patient replies"]
    Replies --> Processor["Reply processor"]
    Processor --> Logs["Reply tracking and outcome logs"]
    Processor --> Clinic
    Staff["Staff approval CLI"] --> Clinic
```

The clinic mock loads appointments from CSV into memory. The reminder sender retrieves current appointment records from that API rather than repeatedly reading the original CSV, so it can account for current statuses. Patient replies are retrieved from the SMS mock and applied through the Clinic API. Rescheduling requests preserve the original booking until an explicit staff approval operation supplies a new date and time.

## Project structure

```text
bayani-clinic-automation/
├── data/
│   └── schedule_2026-11-03.csv
├── src/
│   ├── automation/
│   │   ├── approveReschedule.ts
│   │   ├── processReplies.ts
│   │   ├── readSchedule.ts
│   │   └── sendReminders.ts
│   ├── mocks/
│   │   ├── clinicApi.ts
│   │   └── smsApi.ts
│   ├── services/
│   │   ├── clinicService.ts
│   │   └── smsService.ts
│   ├── utils/
│   │   ├── appointmentSchema.ts
│   │   ├── generateSchedule.ts
│   │   ├── reminderTracker.ts
│   │   ├── replyProcessingLog.ts
│   │   └── replyTracker.ts
│   └── index.ts
├── tests/
│   ├── parsePatientReply.test.ts
│   ├── processReplies.test.ts
│   ├── readScheduled.test.ts
│   └── sendReminders.test.ts
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

Runtime JSON tracking files, temporary files, dependencies, and compiled output are excluded from version control.

## Getting started

Prerequisites: Node.js and npm, Git, and a terminal. The development workflow was exercised on Windows with PowerShell. A supported Node.js LTS release is recommended for new installations; compatibility with other runtime versions should be verified by running the tests.

After cloning the repository, open its root directory and install the locked dependencies:

```powershell
npm ci
npm run build
npm test
```

The project uses local mock endpoints and requires no live SMS credentials. All commands below should be run from the project root.

Validate the included historical schedule:

```powershell
npx tsx src/automation/readSchedule.ts
```

For a fresh clone, initialize any missing reply tracking files (do not overwrite an existing history):

```powershell
foreach ($file in @('processedReplies.json', 'replyProcessingLog.json')) {
    $path = Join-Path '.\data' $file
    if (-not (Test-Path $path)) {
        Set-Content -Path $path -Value '[]' -Encoding ascii
    }
}
```

The reminder tracker creates `data/sentReminders.json` when it records its first successful send.

### Start both mock APIs

In separate terminals, run:

```powershell
# Terminal 1: clinic API
npx tsx src/mocks/clinicApi.ts
```

```powershell
# Terminal 2: SMS API
npx tsx src/mocks/smsApi.ts
```

Keep both running. Use a third terminal for automation commands. The mock APIs are intended for local development only; do not expose them publicly.

### Preview and send reminders

The supplied CSV contains appointments dated November 3, 2026. Use November 2, 2026 as the reference date for this historical simulation:

```powershell
# Preview only — no SMS requests
npx tsx src/automation/sendReminders.ts 2026-11-02

# Explicitly send through the mock API
npx tsx src/automation/sendReminders.ts 2026-11-02 --send

# Repeat to demonstrate duplicate prevention
npx tsx src/automation/sendReminders.ts 2026-11-02 --send
```

Without a reference date, the CLI uses the current calendar date in Asia/Manila. Only appointments with `scheduled` status on the following day are eligible in this MVP. The historical fixture will not match most current dates.

Example message:

```text
Hello! This is Bayani Family Clinic. Reminder: Your appointment is on 2026-11-03 at 08:00. Reply CONFIRM to confirm, CANCEL to cancel, or RESCHEDULE to request a new schedule.
```

### Simulate patient replies

Use the following PowerShell demonstration with a fresh synthetic clinic state:

```powershell
$testReplies = @(
    @{ appointmentId = 'APT001'; message = 'CONFIRM' }
    @{ appointmentId = 'APT002'; message = 'CANCEL' }
    @{ appointmentId = 'APT003'; message = 'RESCHEDULE' }
)

foreach ($reply in $testReplies) {
    $appointment = (Invoke-RestMethod `
        -Uri "http://localhost:5002/api/appointments/$($reply.appointmentId)").data
    $body = @{
        phoneNumber = $appointment.phone_number
        message = $reply.message
    } | ConvertTo-Json
    Invoke-RestMethod `
        -Uri 'http://localhost:5001/api/sms/replies' `
        -Method Post -ContentType 'application/json' -Body $body
}

npx tsx src/automation/processReplies.ts
```

The processor matches a reply to exactly one currently scheduled appointment by phone number. Ambiguous or unmatched replies require review. Running it again without new replies demonstrates duplicate-reply protection.

### Approve a reschedule

After the simulated `RESCHEDULE` reply for APT003 has been processed:

```powershell
npx tsx src/automation/approveReschedule.ts APT003 2026-11-04 10:00
```

A successful approval changes the status to `rescheduled`. An invalid date, invalid status transition, or overlapping appointment is rejected.

Verify the resulting appointment statuses:

```powershell
(Invoke-RestMethod -Uri 'http://localhost:5002/api/appointments').data |
    Select-Object -First 5 appointment_id, appointment_date, appointment_time, status |
    Format-Table -AutoSize
```

The mock APIs store messages and appointments in memory, so restarting them resets their state. Local tracking history persists across restarts. For reproducible fresh demonstrations, use a separate clean copy of the project instead of deleting existing runtime history indiscriminately.

## Mock API reference

| API | Method | Endpoint | Purpose |
| --- | --- | --- | --- |
| Clinic (5002) | GET | `/api/appointments` | List appointments |
| Clinic (5002) | GET | `/api/appointments/:id` | Retrieve an appointment |
| Clinic (5002) | PATCH | `/api/appointments/:id` | Apply an allowed status or schedule update |
| SMS (5001) | POST | `/api/sms/send` | Accept a simulated outgoing SMS |
| SMS (5001) | GET | `/api/sms/messages` | List outgoing messages |
| SMS (5001) | POST | `/api/sms/replies` | Submit a simulated incoming reply |
| SMS (5001) | GET | `/api/sms/replies` | List incoming replies |

Outgoing SMS and incoming reply requests use `phoneNumber` and `message` fields. Clinic status updates use `status`; staff-approved rescheduling additionally requires `appointment_date` and `appointment_time`.

Supported transitions:

| From | To |
| --- | --- |
| `scheduled` | `confirmed`, `cancelled`, `reschedule_requested` |
| `reschedule_requested` | `rescheduled`, `cancelled` |

## Testing and verified results

```powershell
npm run build
npm test
npm audit
```

The following results were observed during development using the synthetic fixture:

| Verification | Observed result |
| --- | --- |
| TypeScript compilation | Passed |
| Automated tests | 33 passed across 4 files |
| Eligible synthetic appointments in batch demo | 150 |
| Unique persisted reminder keys | 150 |
| Previously recorded reminders skipped on sequential rerun | 150 |
| Additional mock SMS messages generated on that rerun | 0 |
| Failed requests on that rerun | 0 |
| Patient response scenarios integrated | CONFIRM, CANCEL, RESCHEDULE |
| Repeated patient reply processing | All 3 previously handled replies skipped |
| Staff-approved rescheduling | Passed |
| Invalid calendar date and overlapping time rejection | Passed |

The automated suite covers schedule validation (7 tests), reply parsing (7 tests), reply processing (10 tests), and reminder automation (9 tests). Separate manual integration checks exercised the running mock APIs and CLI tools.

Following the upgrade to `csv-parse` version 7.0.3, the application successfully passed TypeScript compilation, all 33 automated tests across four test files, and CSV validation of all 150 synthetic appointments with zero rejected records. The final dependency audit conducted on November 27, 2026, reported zero known vulnerabilities. Audit results are point-in-time observations and do not constitute a security guarantee.

## Privacy and security decisions

- Use synthetic data and mock services only. Never use this demonstration with real patient records or real SMS credentials.
- Keep medical reasons, diagnoses, treatment details, patient names, and phone numbers out of reminder message text. The recipient phone number is still necessary in the simulated SMS API request.
- Retain the original appointment schedule until staff explicitly approves a new booking.
- Exclude runtime tracking records, temporary files, and environment secrets from Git.
- Use minimal reminder keys composed of appointment ID, date, and time. Such identifiers can still be sensitive in a real clinical environment.

The original requirements, privacy notice, external OpenAPI specifications, and sandbox credentials were not supplied during development. The privacy approach and API contracts are therefore conservative project assumptions, not verified interpretations of actual clinic policies or third-party contracts. This demonstration makes no claim of regulatory compliance.

## Assumptions and trade-offs

- Appointments have a fixed 15-minute duration, based on the synthetic schedule intervals.
- Eligibility is limited to scheduled appointments, consistent with the reply processor's status rules.
- Overlap checks compare appointments assigned to the same doctor; cancelled appointments do not block a slot.
- The CLI deliberately requires explicit sending and staff approval operations. There is no background scheduler in the current MVP.
- Sequential processing and JSON persistence keep the demonstration easy to reproduce without a database or message broker.

## Known limitations and future improvements

- Replace in-memory clinic and SMS state with durable storage and reconciliation across restarts.
- Use provider-supported idempotency, transactional persistence, and concurrency controls. Local tracking does not guarantee exactly-once SMS delivery after crashes or ambiguous network failures.
- Add authenticated staff access, authorization, protected transport, consent management, and appropriate retention policies before any real deployment.
- Add scheduled execution, configurable API endpoints, retry policies, and monitoring. The current workflow is manually triggered from the CLI.
- Improve reply-to-appointment correlation for patients with multiple bookings and support rescheduled appointment reminder workflows.
- Add further automated API integration tests and verify installation from a clean checkout on supported Node.js versions.

## AI-assisted development disclosure

This project was developed with ChatGPT assistance for architectural planning, implementation guidance, code examples, debugging, test design, and documentation. The developer implemented the project in the local development environment, executed builds and tests, and verified the observed mock API behavior. AI-assisted suggestions were reviewed through these development and testing steps.

## Author

Dennis Aguilar — independent software development portfolio project.

GitHub: [Denzie21](https://github.com/Denzie21)
