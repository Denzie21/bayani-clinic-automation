
import { describe, it, expect } from "vitest";
import { parsePatientReply } from "../src/automation/processReplies";

describe("parsePatientReply", () => {
  it("should recognize CONFIRM", () => {
    const result = parsePatientReply("CONFIRM");

    expect(result.success).toBe(true);
    expect(result.action).toBe("CONFIRM");
  });

  it("should recognize CANCEL", () => {
    const result = parsePatientReply("CANCEL");

    expect(result.success).toBe(true);
    expect(result.action).toBe("CANCEL");
  });

  it("should recognize RESCHEDULE", () => {
    const result = parsePatientReply("RESCHEDULE");

    expect(result.success).toBe(true);
    expect(result.action).toBe("RESCHEDULE");
  });

  it("should recognize lowercase replies", () => {
    const result = parsePatientReply("confirm");

    expect(result.success).toBe(true);
    expect(result.action).toBe("CONFIRM");
  });

  it("should ignore extra spaces", () => {
    const result = parsePatientReply(" CONFIRM ");

    expect(result.success).toBe(true);
    expect(result.action).toBe("CONFIRM");
  });

  it("should reject unsupported messages", () => {
    const result = parsePatientReply("HELLO");

    expect(result.success).toBe(false);
    expect(result.action).toBe("UNKNOWN");
  });

  it("should reject empty messages", () => {
    const result = parsePatientReply("");

    expect(result.success).toBe(false);
    expect(result.action).toBe("UNKNOWN");
  });
});
