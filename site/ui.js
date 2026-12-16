// ui.js
// Everything the human sees and clicks. It:
//   1. fills in the search form,
//   2. calls app.js actions when forms are submitted or buttons pressed,
//   3. re-draws the page whenever app.js says the state changed.
// It never changes rooms or bookings directly; only app.js actions do that.

import { searchRooms, bookRoom, listMyBookings, cancelBooking, subscribe } from "./app.js";

// ---------- Page elements ----------

const searchForm = document.querySelector("#search-form");
const resultsArea = document.querySelector("#results");
const myBookingsArea = document.querySelector("#my-bookings");
const messageArea = document.querySelector("#message");

// ---------- UI-only state (what's on screen, not booking data) ----------

const view = {
  lastSearch: null, // the criteria from the most recent successful search
  bookingRoomId: null, // room whose "enter a title" form is open
  cancellingBookingId: null, // booking showing the "are you sure?" step
};

// ---------- Small helpers ----------

// Makes user-typed text safe to put inside HTML (so a title like "<b>" shows as text).
function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// "2026-12-17" -> "Thu, Dec 17"
function friendlyDate(dateText) {
  const [year, month, day] = dateText.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// Every half hour from `first` to `last`, e.g. ["08:00", "08:30", ...].
function halfHourTimes(first, last) {
  const times = [];
  for (let minutes = first * 60; minutes <= last * 60; minutes += 30) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    times.push(`${hours}:${minutes % 60 === 0 ? "00" : "30"}`);
  }
  return times;
}

function fillSelect(select, times, selected) {
  select.innerHTML = times
    .map((time) => `<option value="${time}" ${time === selected ? "selected" : ""}>${time}</option>`)
    .join("");
}

function showMessage(type, text) {
  messageArea.className = `message ${type}`;
  messageArea.textContent = text;
  messageArea.hidden = false;
}

function clearMessage() {
  messageArea.hidden = true;
}

// ---------- Setting up the search form ----------

// Default search: tomorrow 14:00–15:00. This deliberately overlaps the
// existing Rainier booking, so you can see that Rainier is hidden from results.
function setUpSearchForm() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  searchForm.date.min = toDateString(new Date());
  searchForm.date.value = toDateString(tomorrow);
  fillSelect(searchForm.start, halfHourTimes(8, 17.5), "14:00");
  fillSelect(searchForm.end, halfHourTimes(8.5, 18), "15:00");
}

function readSearchForm() {
  return {
    date: searchForm.date.value,
    start: searchForm.start.value,
    end: searchForm.end.value,
    people: Number(searchForm.people.value),
    needsVideo: searchForm.needsVideo.checked,
  };
}

// ---------- Rendering ----------

function renderResults() {
  if (!view.lastSearch) return;

  const result = searchRooms(view.lastSearch);
  if (!result.ok) {
    resultsArea.innerHTML = `<p class="muted">${escapeHtml(result.error)}</p>`;
    return;
  }
  if (result.rooms.length === 0) {
    resultsArea.innerHTML = `<p class="muted">${escapeHtml(result.hint)}</p>`;
    return;
  }

  const { date, start, end } = view.lastSearch;
  const heading = `<p class="muted">Free on ${friendlyDate(date)}, ${start}–${end}:</p>`;
  resultsArea.innerHTML = heading + `<ul class="list">${result.rooms.map(roomItemHtml).join("")}</ul>`;
}

function roomItemHtml(room) {
  const features = [
    `${room.capacity} people`,
    room.hasVideo ? "Video" : null,
    room.hasWhiteboard ? "Whiteboard" : null,
  ].filter(Boolean);

  const isBookingThisRoom = view.bookingRoomId === room.id;
  const action = isBookingThisRoom
    ? bookingFormHtml(room)
    : `<button type="button" class="primary" data-action="start-booking" data-room-id="${room.id}">Book</button>`;

  return `
    <li class="item">
      <div>
        <strong>${escapeHtml(room.name)}</strong>
        <span class="muted">· ${escapeHtml(room.building)} building, floor ${room.floor}</span>
        <div class="tags">${features.map((f) => `<span class="tag">${f}</span>`).join("")}</div>
      </div>
      ${action}
    </li>`;
}

// The small inline form that asks for a meeting title before booking.
function bookingFormHtml(room) {
  return `
    <form class="inline-form" data-room-id="${room.id}">
      <input type="text" name="title" placeholder="Meeting title" aria-label="Meeting title for ${escapeHtml(room.name)}" required />
      <button type="submit" class="primary">Confirm booking</button>
      <button type="button" data-action="stop-booking">Never mind</button>
    </form>`;
}

function renderMyBookings() {
  const { bookings } = listMyBookings();
  if (bookings.length === 0) {
    myBookingsArea.innerHTML = `<p class="muted">You have no bookings.</p>`;
    return;
  }
  myBookingsArea.innerHTML = `<ul class="list">${bookings.map(myBookingItemHtml).join("")}</ul>`;
}

function myBookingItemHtml(booking) {
  const isConfirming = view.cancellingBookingId === booking.id;
  const actions = isConfirming
    ? `<span class="confirm-text">Cancel this booking?</span>
       <button type="button" class="danger" data-action="confirm-cancel" data-booking-id="${booking.id}">Yes, cancel</button>
       <button type="button" data-action="keep-booking">Keep it</button>`
    : `<button type="button" data-action="start-cancel" data-booking-id="${booking.id}">Cancel</button>`;

  return `
    <li class="item">
      <div>
        <strong>${escapeHtml(booking.title)}</strong>
        <div class="muted">${escapeHtml(booking.roomName)} · ${friendlyDate(booking.date)}, ${booking.start}–${booking.end}</div>
      </div>
      <div class="actions">${actions}</div>
    </li>`;
}

function render() {
  renderResults();
  renderMyBookings();
}

// ---------- Event handlers ----------

function handleSearch(event) {
  event.preventDefault(); // stop the browser from reloading the page
  clearMessage();
  view.bookingRoomId = null;

  const criteria = readSearchForm();
  const result = searchRooms(criteria);
  if (!result.ok) {
    showMessage("error", result.error);
    return;
  }
  view.lastSearch = criteria;
  render();
}

function handleBookingSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const result = bookRoom({
    ...view.lastSearch,
    roomId: form.dataset.roomId,
    // form.elements.title (not form.title, which is the form's own tooltip attribute)
    title: form.elements.title.value,
  });

  if (!result.ok) {
    showMessage("error", result.error);
    return;
  }
  const { booking } = result;
  view.bookingRoomId = null;
  showMessage("success", `Booked ${booking.roomName} on ${friendlyDate(booking.date)}, ${booking.start}–${booking.end}: "${booking.title}".`);
  render();
}

function handleConfirmCancel(bookingId) {
  const result = cancelBooking({ bookingId });
  view.cancellingBookingId = null;
  if (!result.ok) {
    showMessage("error", result.error);
  } else {
    showMessage("success", `Cancelled "${result.cancelled.title}" in ${result.cancelled.roomName}.`);
  }
  render();
}

// One click listener for the whole page. Buttons say what they do with data-action="...".
// This is called "event delegation": it keeps working even after we re-draw the HTML.
function handleClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, roomId, bookingId } = button.dataset;
  if (action === "start-booking") {
    view.bookingRoomId = roomId;
    renderResults();
    resultsArea.querySelector(".inline-form input")?.focus();
  } else if (action === "stop-booking") {
    view.bookingRoomId = null;
    renderResults();
  } else if (action === "start-cancel") {
    view.cancellingBookingId = bookingId;
    renderMyBookings();
  } else if (action === "keep-booking") {
    view.cancellingBookingId = null;
    renderMyBookings();
  } else if (action === "confirm-cancel") {
    handleConfirmCancel(bookingId);
  }
}

// Booking forms are created dynamically, so we listen for submits on their container.
function handleResultsSubmit(event) {
  if (event.target.matches(".inline-form")) handleBookingSubmit(event);
}

// ---------- Start up ----------

setUpSearchForm();
searchForm.addEventListener("submit", handleSearch);
resultsArea.addEventListener("submit", handleResultsSubmit);
document.addEventListener("click", handleClick);

// Re-draw whenever app.js state changes (from this page now, or from AI agents in phase 2).
subscribe(render);
render();
