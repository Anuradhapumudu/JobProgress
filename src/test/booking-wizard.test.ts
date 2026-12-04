import { describe, expect, it } from "vitest";
import { buildTimeSlots, isValidEmail } from "@/lib/booking-utils";
import type { BookingConfig } from "@/lib/workroo-api";

const config: BookingConfig = {
  timeOpen: "09:00:00",
  timeClose: "11:00:00",
  bookingSlotDurationMinutes: 30,
  bookingMaxAdvanceDays: 30,
};

describe("booking helpers", () => {
  it("excludes slots at or before the current local time on the selected day", () => {
    const now = new Date(2026, 11, 3, 9, 30, 0);
    const slots = buildTimeSlots(new Date(2026, 11, 3), config, now);
    expect(slots.map((slot) => slot.value)).toEqual(["10:00:00", "10:30:00"]);
  });

  it("keeps opening-hour slots for a future day", () => {
    const slots = buildTimeSlots(new Date(2026, 11, 4), config, new Date(2026, 11, 3, 10, 0, 0));
    expect(slots[0]?.value).toBe("09:00:00");
    expect(slots).toHaveLength(4);
  });

  it("validates trimmed email addresses", () => {
    expect(isValidEmail("  person@example.com  ")).toBe(true);
    expect(isValidEmail("person@localhost")).toBe(false);
    expect(isValidEmail("person example@example.com")).toBe(false);
  });
});
