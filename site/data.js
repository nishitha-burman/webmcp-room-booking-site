// data.js
// The STARTING mock data for the site: rooms and existing bookings.
// Nothing here changes at runtime. app.js makes its own copy, so reloading
// the page always resets everything back to exactly this data.
//
// Dates are calculated relative to today, so the data never goes stale.

// Returns a date string like "2026-12-17" for today + `daysFromToday`,
// using the browser's local time (not UTC).
function dateFromToday(daysFromToday) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const today = dateFromToday(0);
const tomorrow = dateFromToday(1);
const dayAfterTomorrow = dateFromToday(2);

export const rooms = [
  { id: "rainier", name: "Rainier", building: "North", floor: 3, capacity: 8, hasVideo: true, hasWhiteboard: true },
  { id: "baker", name: "Baker", building: "North", floor: 2, capacity: 2, hasVideo: false, hasWhiteboard: false },
  { id: "olympus", name: "Olympus", building: "South", floor: 5, capacity: 14, hasVideo: true, hasWhiteboard: true },
  { id: "adams", name: "Adams", building: "South", floor: 1, capacity: 4, hasVideo: true, hasWhiteboard: false },
  { id: "st-helens", name: "St. Helens", building: "North", floor: 2, capacity: 6, hasVideo: false, hasWhiteboard: true },
  { id: "hood", name: "Hood", building: "South", floor: 4, capacity: 10, hasVideo: true, hasWhiteboard: true },
];

// Times are "HH:MM" in 24-hour local time. `owner: "me"` marks the current user.
export const bookings = [
  // Deliberate conflict: Rainier is the popular video room, already taken tomorrow 14:00–15:00.
  { id: "b1", roomId: "rainier", date: tomorrow, start: "14:00", end: "15:00", title: "Design review", owner: "Priya" },
  { id: "b2", roomId: "olympus", date: tomorrow, start: "10:00", end: "12:00", title: "All-hands prep", owner: "Marcus" },
  { id: "b3", roomId: "adams", date: today, start: "16:00", end: "17:00", title: "Interview", owner: "Lena" },
  { id: "b4", roomId: "hood", date: dayAfterTomorrow, start: "09:00", end: "10:30", title: "Sprint planning", owner: "Diego" },
  { id: "b5", roomId: "st-helens", date: tomorrow, start: "11:00", end: "11:30", title: "1:1 with manager", owner: "me" },
];
