export const MIN_BOOKING_HOURS = 2;

export function minimumBookingHours(configured: number) {
  return Math.max(MIN_BOOKING_HOURS, configured);
}

export function maximumBookingHours(
  space: { maxBookingHours: number; hourlyQuotaCost: number },
  quotaRemaining: number,
) {
  return Math.min(space.maxBookingHours, Math.floor(quotaRemaining / space.hourlyQuotaCost));
}
