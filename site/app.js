// app.js
// The "brain" of the site: it holds the current state (rooms and bookings)
// and exposes the actions that change or read it:
//   searchRooms, getRoomDetails, bookRoom, listMyBookings, cancelBooking
//
// Rules for this file:
// - Actions NEVER touch the page (no DOM code here). That keeps them reusable:
//   the human UI (ui.js) and, in phase 2, AI agents (tools.js) call the same ones.
// - Every action takes ONE plain object as input and returns a plain object:
//     { ok: true, ...details }          on success
//     { ok: false, error: "why + fix" } on failure
// - After any change, we call notify() so subscribers (like ui.js) can re-render.

import { rooms as startingRooms, bookings as startingBookings } from "./data.js";

// ---------- Booking rules ----------

const OPENING_TIME = "08:00";
const CLOSING_TIME = "18:00";
const STEP_MINUTES = 30;
const MAX_BOOKING_MINUTES = 4 * 60;
const CURRENT_USER = "me";

// ---------- State ----------

// structuredClone makes a deep copy so we never modify the starting data.
// Reloading the page re-runs this line, which is why everything resets.
const state = {
  rooms: structuredClone(startingRooms),
  bookings: structuredClone(startingBookings),
};

let nextBookingNumber = 1;

// ---------- Subscribers ----------

const subscribers = [];

// Call `callback` every time the state changes. Returns a function to unsubscribe.
export function subscribe(callback) {
  subscribers.push(callback);
  return () => subscribers.splice(subscribers.indexOf(callback), 1);
}

function notify() {
  subscribers.forEach((callback) => callback());
}

// ---------- Small time and date helpers ----------

// "14:30" -> 870 (minutes since midnight). Returns NaN if the text isn't HH:MM.
function toMinutes(time) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(time ?? ""));
  if (!match) return NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return NaN;
  return hours * 60 + minutes;
}

// 870 -> "14:30"
function toTime(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

// Today's date as "YYYY-MM-DD" in local time.
function todayDate() {
  const now = new Date();
  return toDateString(now);
}

function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// True if the text is a real calendar date in "YYYY-MM-DD" form.
function isValidDate(dateText) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateText ?? ""))) return false;
  const [year, month, day] = dateText.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  // JavaScript quietly "rolls over" bad dates (Feb 30 -> Mar 2), so check it round-trips.
  return toDateString(date) === dateText;
}

// Turns "2026-12-17" into a friendly label: "today", "tomorrow" or "on Fri, Dec 18".
function describeDate(dateText) {
  const [year, month, day] = dateText.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (dateText === todayDate()) return "today";
  if (dateText === toDateString(tomorrow)) return "tomorrow";
  const label = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  return `on ${label}`;
}

// Minutes since midnight right now, used to block bookings in the past.
function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

// ---------- Lookup helpers ----------

function findRoom(roomId) {
  return state.rooms.find((room) => room.id === roomId);
}

function roomIdList() {
  return state.rooms.map((room) => room.id).join(", ");
}

// Two time ranges overlap if each one starts before the other ends.
// (So 14:00–15:00 and 15:00–16:00 do NOT overlap: back-to-back is fine.)
function rangesOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

// Returns the existing booking that clashes with this time, or undefined if the room is free.
function findConflict(roomId, date, start, end) {
  return state.bookings.find(
    (booking) =>
      booking.roomId === roomId &&
      booking.date === date &&
      rangesOverlap(toMinutes(start), toMinutes(end), toMinutes(booking.start), toMinutes(booking.end))
  );
}

function isRoomFree(roomId, date, start, end) {
  return !findConflict(roomId, date, start, end);
}

// After a conflict, find the next start time (same meeting length) when the room is free.
function findNextFreeStart(roomId, date, start, end) {
  const length = toMinutes(end) - toMinutes(start);
  const latestStart = toMinutes(CLOSING_TIME) - length;

  for (let candidate = toMinutes(start) + STEP_MINUTES; candidate <= latestStart; candidate += STEP_MINUTES) {
    if (isRoomFree(roomId, date, toTime(candidate), toTime(candidate + length))) {
      return toTime(candidate);
    }
  }
  return null;
}

// Lists the requested features this room lacks, e.g. ["video"]. Empty list = has everything asked for.
function missingFeatures(room, { needsVideo, needsWhiteboard }) {
  const missing = [];
  if (needsVideo && !room.hasVideo) missing.push("video");
  if (needsWhiteboard && !room.hasWhiteboard) missing.push("a whiteboard");
  return missing;
}

// Rooms that are free at this time, fit the group and have every requested feature.
// Used by search AND by booking error messages, so both apply exactly the same rules.
function findAvailableRooms({ date, start, end, people, needsVideo, needsWhiteboard, excludeRoomId }) {
  return state.rooms.filter(
    (room) =>
      room.id !== excludeRoomId &&
      room.capacity >= people &&
      missingFeatures(room, { needsVideo, needsWhiteboard }).length === 0 &&
      isRoomFree(room.id, date, start, end)
  );
}

// The shape of a booking we hand back to callers (adds the room name and an isMine flag).
function describeBooking(booking) {
  return {
    id: booking.id,
    roomId: booking.roomId,
    roomName: findRoom(booking.roomId)?.name ?? booking.roomId,
    date: booking.date,
    start: booking.start,
    end: booking.end,
    title: booking.title,
    isMine: booking.owner === CURRENT_USER,
  };
}

function sortByDateAndTime(a, b) {
  return a.date.localeCompare(b.date) || a.start.localeCompare(b.start);
}

// ---------- Validation (shared by search and booking) ----------

// Checks date + start + end against the booking rules.
// Returns an error message (string) if something is wrong, or null if all good.
function validateTimeSlot({ date, start, end }) {
  if (!isValidDate(date)) {
    return `"${date ?? ""}" isn't a valid date. Use the format YYYY-MM-DD, for example ${todayDate()}.`;
  }

  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);
  if (Number.isNaN(startMinutes)) {
    return `Start time "${start ?? ""}" isn't valid. Use 24-hour HH:MM format, for example 14:00.`;
  }
  if (Number.isNaN(endMinutes)) {
    return `End time "${end ?? ""}" isn't valid. Use 24-hour HH:MM format, for example 15:00.`;
  }

  if (startMinutes % STEP_MINUTES !== 0 || endMinutes % STEP_MINUTES !== 0) {
    const roundedStart = toTime(startMinutes - (startMinutes % STEP_MINUTES));
    return `Times must be on the hour or half hour (for example 14:00 or 14:30). Try starting at ${roundedStart}.`;
  }

  if (startMinutes < toMinutes(OPENING_TIME) || endMinutes > toMinutes(CLOSING_TIME)) {
    return `Rooms can only be booked between ${OPENING_TIME} and ${CLOSING_TIME}. Choose a time inside those hours.`;
  }

  if (endMinutes <= startMinutes) {
    return `The end time (${end}) must be after the start time (${start}). Try an end time of ${toTime(startMinutes + STEP_MINUTES)} or later.`;
  }

  const length = endMinutes - startMinutes;
  if (length > MAX_BOOKING_MINUTES) {
    return `Bookings can be at most 4 hours, but ${start}–${end} is ${length / 60} hours. Try ending by ${toTime(startMinutes + MAX_BOOKING_MINUTES)}, or split it into two bookings.`;
  }

  if (date < todayDate()) {
    return `${date} is in the past. Choose today (${todayDate()}) or a later date.`;
  }
  if (date === todayDate() && startMinutes < minutesNow()) {
    return `${start} today has already passed. Choose a later time today or a future date.`;
  }

  return null;
}

// Returns an error message if `people` isn't a whole number of at least 1, otherwise null.
function validatePeople(people) {
  if (!Number.isInteger(people) || people < 1) {
    return `Number of people must be a whole number of at least 1 (you gave "${people ?? ""}").`;
  }
  return null;
}

// ---------- Actions ----------

// Find rooms that are free for the given time and fit the group.
// Input: { date, start, end, people = 1, needsVideo = false, needsWhiteboard = false }
// Output: { ok: true, rooms: [...], hint? } where rooms only contains AVAILABLE rooms.
export function searchRooms({ date, start, end, people = 1, needsVideo = false, needsWhiteboard = false } = {}) {
  const error = validateTimeSlot({ date, start, end }) ?? validatePeople(people);
  if (error) return { ok: false, error };

  const availableRooms = findAvailableRooms({ date, start, end, people, needsVideo, needsWhiteboard });

  const result = { ok: true, date, start, end, people, rooms: structuredClone(availableRooms) };
  if (availableRooms.length === 0) {
    result.hint = `No rooms are free ${describeDate(date)} ${start}–${end} for ${people} people with those features. Try a different time, a different day, or fewer requirements.`;
  }
  return result;
}

// Get a room's details plus its bookings (for one date if given, otherwise all of them).
// Input: { roomId, date? }
export function getRoomDetails({ roomId, date } = {}) {
  const room = findRoom(roomId);
  if (!room) {
    return { ok: false, error: `There is no room with id "${roomId ?? ""}". Valid room ids are: ${roomIdList()}.` };
  }
  if (date !== undefined && !isValidDate(date)) {
    return { ok: false, error: `"${date}" isn't a valid date. Use the format YYYY-MM-DD, for example ${todayDate()}.` };
  }

  const roomBookings = state.bookings
    .filter((booking) => booking.roomId === roomId && (date === undefined || booking.date === date))
    .sort(sortByDateAndTime)
    .map(describeBooking);

  return { ok: true, room: structuredClone(room), bookings: roomBookings };
}

// Book a room for the current user.
// Input: { roomId, date, start, end, people, title, needsVideo = false, needsWhiteboard = false }
export function bookRoom({ roomId, date, start, end, people, title, needsVideo = false, needsWhiteboard = false } = {}) {
  const room = findRoom(roomId);
  if (!room) {
    return { ok: false, error: `There is no room with id "${roomId ?? ""}". Valid room ids are: ${roomIdList()}.` };
  }

  const cleanTitle = String(title ?? "").trim();
  if (!cleanTitle) {
    return { ok: false, error: `Please give the meeting a title, for example "Team sync".` };
  }

  const error = validateTimeSlot({ date, start, end }) ?? validatePeople(people);
  if (error) return { ok: false, error };

  // Requirements like "needs video" are checked here too, not only in search,
  // so a caller that skips search (like an agent) can't book a room that lacks them.
  const criteria = { date, start, end, people, needsVideo, needsWhiteboard };
  const missing = missingFeatures(room, criteria);
  if (missing.length > 0) {
    return { ok: false, error: missingFeaturesError(room, missing, criteria) };
  }

  if (people > room.capacity) {
    return { ok: false, error: capacityError(room, criteria) };
  }

  const conflict = findConflict(roomId, date, start, end);
  if (conflict) {
    return { ok: false, error: conflictError(room, conflict, criteria) };
  }

  const booking = {
    id: `my-${nextBookingNumber++}`,
    roomId,
    date,
    start,
    end,
    title: cleanTitle,
    owner: CURRENT_USER,
  };
  state.bookings.push(booking);
  notify();

  return { ok: true, booking: describeBooking(booking) };
}

// Example: "St. Helens doesn't have video. Try a room that does, such as Hood."
function missingFeaturesError(room, missing, criteria) {
  const message = `${room.name} doesn't have ${missing.join(" or ")}.`;
  const alternatives = findAvailableRooms({ ...criteria, excludeRoomId: room.id });
  if (alternatives.length === 0) {
    return `${message} No room with everything you asked for is free then; try a different time.`;
  }
  return `${message} Try a room that does, such as ${alternatives[0].name}.`;
}

// Example: "Baker fits 2 people, but you asked for 5. Try a larger room such as Rainier (8)."
function capacityError(room, criteria) {
  const message = `${room.name} fits ${room.capacity} people, but you asked for ${criteria.people}.`;
  const bigger = findAvailableRooms({ ...criteria, excludeRoomId: room.id });
  if (bigger.length === 0) {
    return `${message} No larger room with the requested features is free at that time; try a different time or split the group.`;
  }
  // Suggest the two smallest rooms that still fit, so we don't over-allocate big rooms.
  const suggestions = bigger
    .sort((a, b) => a.capacity - b.capacity)
    .slice(0, 2)
    .map((r) => `${r.name} (${r.capacity})`)
    .join(" or ");
  return `${message} Try a larger room such as ${suggestions}.`;
}

// Example: "Rainier is already booked 14:00–15:00 tomorrow. Try 15:00 or another room such as Hood."
function conflictError(room, conflict, criteria) {
  const { date, start, end } = criteria;
  const message = `${room.name} is already booked ${conflict.start}–${conflict.end} ${describeDate(date)}.`;
  const nextStart = findNextFreeStart(room.id, date, start, end);
  const alternatives = findAvailableRooms({ ...criteria, excludeRoomId: room.id });

  const timeTip = nextStart ? `Try ${nextStart}` : "Try another day";
  const roomTip = alternatives.length > 0 ? ` or another room such as ${alternatives[0].name}` : "";
  return `${message} ${timeTip}${roomTip}.`;
}

// List the current user's bookings, soonest first.
export function listMyBookings() {
  const myBookings = state.bookings
    .filter((booking) => booking.owner === CURRENT_USER)
    .sort(sortByDateAndTime)
    .map(describeBooking);
  return { ok: true, bookings: myBookings };
}

// Cancel one of the current user's bookings.
// Input: { bookingId }
export function cancelBooking({ bookingId } = {}) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return {
      ok: false,
      error: `There is no booking with id "${bookingId ?? ""}". Check "My bookings" (listMyBookings) for your booking ids.`,
    };
  }
  if (booking.owner !== CURRENT_USER) {
    return {
      ok: false,
      error: `That booking belongs to someone else, so you can't cancel it. You can only cancel your own bookings.`,
    };
  }

  state.bookings = state.bookings.filter((b) => b.id !== bookingId);
  notify();

  return { ok: true, cancelled: describeBooking(booking) };
}
