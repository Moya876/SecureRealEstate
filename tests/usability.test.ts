import { describe, expect, it } from "vitest";
import { z } from "zod";
import { dateTime } from "@/lib/format";
import { reviewInput, submissionInput } from "@/lib/validation";
import { validationMessage } from "@/lib/validation-message";

describe("clear validation and sharing expiry", () => {
  it("identifies invalid fields without repeating submitted personal information", () => {
    const result = z.object({ employerEmail: z.email() }).safeParse({ employerEmail: "private-personal-value" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(validationMessage(result.error)).toBe("Employer reference email: Enter a valid email address.");
    expect(validationMessage(result.error)).not.toContain("private-personal-value");
    const unknown = z.object({ privateInternalPath: z.string().min(3) }).safeParse({ privateInternalPath: "x" });
    if (!unknown.success) expect(validationMessage(unknown.error)).toBe("Check the form fields and try again.");
    const missingReviewMessage = reviewInput.safeParse({ outcome: "needs_information", internalNotes: "Review needs more evidence", tenantMessage: "" });
    expect(missingReviewMessage.success).toBe(false);
    if (!missingReviewMessage.success) expect(validationMessage(missingReviewMessage.error)).toBe("Explain what information the tenant needs to provide.");
  });
  it("points to the correct reference when a nested contact is missing", () => {
    const result = submissionInput.safeParse({ legalName: "Tenant", phone: "8765550100", currentAddress: "Kingston address", employmentStatus: "employed", employerName: "Employer", employerEmail: "employer@example.com", landlordReferences: [{ name: "First landlord", phone: "8765550101" }, { name: "Second landlord" }] });
    expect(result.success).toBe(false);
    if (!result.success) expect(validationMessage(result.error)).toBe("Previous-landlord reference 2, phone: Add a phone number or email for each reference.");
  });
  it("uses Jamaica's date and time when a UTC expiry falls on the following day", () => {
    const formatted = dateTime("2026-12-20T02:30:00.000Z");
    expect(formatted).toContain("19");
    expect(formatted).toContain("9:30");
    expect(formatted).toContain("Jamaica time");
    expect(formatted).not.toContain("UTC");
    expect(dateTime(new Date("2026-12-20T02:30:00.000Z"))).toBe(formatted);
  });
  it("handles absent or invalid expiry dates without displaying a misleading time", () => {
    expect(dateTime(null)).toBe("Not available");
    expect(dateTime("invalid")).toBe("Not available");
  });
});
