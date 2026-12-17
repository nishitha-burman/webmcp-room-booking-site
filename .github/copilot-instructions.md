# Project rules

This is a small learning project for exploring WebMCP: a meeting room booking website.

- Vanilla HTML, CSS and JavaScript only. No frameworks, no build step, no npm dependencies for the site itself.
- Use ES modules (`<script type="module">`).
- Optimize for readability. The owner is a PM learning this, not a full-time engineer: short functions, clear names, a comment at the top of each file explaining its job, and comments on anything non-obvious.
- All data is mock data held in memory. Reloading the page resets everything to the starting data. Do not use localStorage, IndexedDB or a backend.
- Separation of concerns:
  - `site/data.js`: the starting mock data only.
  - `site/app.js`: state and actions: `searchRooms`, `getRoomDetails`, `bookRoom`, `listMyBookings`, `cancelBooking`. Actions never touch the DOM. Each action returns a plain object: `{ ok: true, ... }` on success, or `{ ok: false, error: "<clear, human-readable reason>" }` on failure. After any state change, app.js notifies subscribers through a simple `subscribe(callback)` function.
  - `site/ui.js`: renders the page and wires up forms and buttons. It only calls app.js actions and re-renders when notified.
  - `site/tools.js`: WebMCP tool definitions that call the SAME app.js actions. Humans and agents must share the same actions so they get identical behavior. Room requirements (`needsVideo`, `needsWhiteboard`) are enforced by `bookRoom`, not only by search, so the `book_room` tool must accept them and pass them straight through.
  - `site/webmcp.js`: registers the tools when the browser supports WebMCP. It's the only file allowed to touch the WebMCP API.
- The site runs with one command from the repo root and is served at http://localhost:8080 (for example with `npx serve` or `python -m http.server`).
