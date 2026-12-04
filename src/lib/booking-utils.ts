import type { BookingConfig } from "@/lib/workroo-api";

export function buildTimeSlots(date: Date, config: BookingConfig, now = new Date()) {
  const open = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let close = new Date(open);
  const [openHours = "0", openMinutes = "0", openSeconds = "0"] = config.timeOpen.split(":");
  const [closeHours = "0", closeMinutes = "0", closeSeconds = "0"] = config.timeClose.split(":");
  open.setHours(Number(openHours), Number(openMinutes), Number(openSeconds), 0);
  close.setHours(Number(closeHours), Number(closeMinutes), Number(closeSeconds), 0);
  if (close <= open) {
    close = new Date(close.getTime() + 24 * 60 * 60 * 1000);
  }
  const durationMinutes = Math.max(5, config.bookingSlotDurationMinutes || 30);
  const slots: { label: string; value: string }[] = [];
  let cursor = new Date(open);
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  while (cursor < close) {
    const hh = String(cursor.getHours()).padStart(2, "0");
    const mm = String(cursor.getMinutes()).padStart(2, "0");
    if (!isToday || cursor > now) {
      slots.push({
        label: cursor.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        value: `${hh}:${mm}:00`,
      });
    }
    cursor = new Date(cursor.getTime() + durationMinutes * 60_000);
  }
  return slots;
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
