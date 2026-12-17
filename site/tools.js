// Describes the five agent tools and sends their inputs to the same actions the page uses.

import { bookRoom, cancelBooking, getRoomDetails, listMyBookings, searchRooms } from "./app.js";

const dateField = { type: "string", description: "Local calendar date in YYYY-MM-DD format." };
const roomIdField = { type: "string", description: "Room ID from search_rooms, not the display name." };
const slotFields = {
  date: dateField,
  start: { type: "string", description: "Local start time in 24-hour HH:MM format, on the hour or half hour." },
  end: { type: "string", description: "Local end time in 24-hour HH:MM format, on the hour or half hour." },
  people: { type: "integer", minimum: 1, description: "Number of people attending." },
  needsVideo: { type: "boolean", default: false, description: "True if the meeting requires video." },
  needsWhiteboard: { type: "boolean", default: false, description: "True if the meeting requires a whiteboard." },
};
const requiredSlotFields = ["date", "start", "end", "people"];

function objectSchema(properties, required = []) {
  return { type: "object", properties, required, additionalProperties: false };
}

const definitions = [
  {
    name: "search_rooms",
    description: "Find available meeting rooms that fit the group and have the requested equipment. Returns room IDs for booking.",
    inputSchema: objectSchema(slotFields, requiredSlotFields),
    annotations: { readOnlyHint: true },
    action: searchRooms,
  },
  {
    name: "get_room_details",
    description: "Look up a room's capacity, equipment, location, and existing bookings. Omit the date to see all its bookings.",
    inputSchema: objectSchema({ roomId: roomIdField, date: dateField }, ["roomId"]),
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    action: getRoomDetails,
  },
  {
    name: "book_room",
    description: "Create a booking in My bookings. Ask for missing booking details and carry over any video or whiteboard requirements from the request.",
    inputSchema: objectSchema({
      roomId: roomIdField,
      ...slotFields,
      title: { type: "string", description: "Meeting title to show in My bookings." },
    }, ["roomId", ...requiredSlotFields, "title"]),
    annotations: { untrustedContentHint: true },
    action: bookRoom,
  },
  {
    name: "list_my_bookings",
    description: "List the current user's bookings, including the booking IDs needed for cancellation.",
    inputSchema: objectSchema({}),
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    action: listMyBookings,
  },
  {
    name: "cancel_booking",
    description: "Cancel one booking the current user asked to cancel. Use list_my_bookings to find its ID.",
    inputSchema: objectSchema({
      bookingId: { type: "string", description: "Booking ID from list_my_bookings." },
    }, ["bookingId"]),
    annotations: { untrustedContentHint: true },
    action: cancelBooking,
  },
];

// Check the tool's argument names and types even if a caller skips schema validation.
// app.js still owns the booking rules, such as opening hours and room capacity.
function inputError(input, { properties, required }) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Provide the tool arguments as an object, or {} for a tool with no arguments.";
  }
  for (const name of required) {
    if (!Object.hasOwn(input, name)) return `Missing "${name}". Provide that field and try again.`;
  }
  for (const [name, value] of Object.entries(input)) {
    if (!Object.hasOwn(properties, name)) return `Unknown argument "${name}". Use the fields in this tool's schema.`;
    const { type } = properties[name];
    const isValid = type === "integer" ? Number.isInteger(value) : typeof value === type;
    if (!isValid) return `Invalid "${name}". Use a value of type ${type}.`;
  }
  return null;
}

export const tools = definitions.map(({ action, inputSchema, ...metadata }) => ({
  ...metadata,
  inputSchema,
  execute(input = {}) {
    const error = inputError(input, inputSchema);
    return error ? { ok: false, error } : action(input);
  },
}));
