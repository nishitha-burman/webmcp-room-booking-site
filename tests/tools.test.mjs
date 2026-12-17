// Checks that tool calls respect booking rules and share state with the page's actions.

import assert from "node:assert/strict";
import { test } from "node:test";
import { listMyBookings, subscribe } from "../site/app.js";
import { tools } from "../site/tools.js";

function call(name, input) {
  return tools.find((tool) => tool.name === name).execute(input);
}

const date = listMyBookings().bookings[0].date;
const slot = { date, start: "14:00", end: "15:00", people: 4 };

test("search excludes the conflicted room, and details explain when it's booked", () => {
  const search = call("search_rooms", { ...slot, needsVideo: true, needsWhiteboard: true });
  assert.equal(search.ok, true);
  assert.ok(search.rooms.some((room) => room.id === "hood"));
  assert.ok(search.rooms.every((room) => room.id !== "rainier" && room.hasVideo && room.hasWhiteboard));

  const details = call("get_room_details", { roomId: "rainier", date });
  assert.equal(details.ok, true);
  assert.ok(details.bookings.some((booking) => booking.start === slot.start && booking.end === slot.end));
});

test("booking directly cannot bypass equipment requirements or a time conflict", () => {
  const request = { ...slot, title: "Team sync" };
  const before = listMyBookings();
  for (const [input, message] of [
    [{ roomId: "st-helens", needsVideo: true }, /doesn't have video/],
    [{ roomId: "adams", needsWhiteboard: true }, /doesn't have a whiteboard/],
    [{ roomId: "rainier", needsVideo: true }, /already booked/],
    [{ roomId: "st-helens", needsVideo: "true" }, /Invalid "needsVideo"/],
  ]) {
    const result = call("book_room", { ...request, ...input });
    assert.equal(result.ok, false);
    assert.match(result.error, message);
  }
  assert.deepEqual(listMyBookings(), before);
});

test("booking and cancelling through tools update the state the page subscribes to", () => {
  const before = listMyBookings();
  const updates = [];
  const unsubscribe = subscribe(() => updates.push(listMyBookings()));
  try {
    const result = call("book_room", {
      ...slot, roomId: "hood", title: "Demo", needsVideo: true, needsWhiteboard: true,
    });
    assert.equal(result.ok, true);
    assert.deepEqual(call("list_my_bookings"), updates[0]);
    assert.ok(updates[0].bookings.some((booking) => booking.id === result.booking.id));

    const cancelled = call("cancel_booking", { bookingId: result.booking.id });
    assert.equal(cancelled.ok, true);
    assert.deepEqual(updates[1], before);
    assert.equal(updates.length, 2);
  } finally {
    unsubscribe();
  }
});
