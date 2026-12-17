# WebMCP Room Booking Site

A learning project for exploring [WebMCP](https://github.com/webmachinelearning/webmcp): a meeting room booking website that people can use directly and agents can use through WebMCP tools.

The key idea: humans and agents share the **same actions** (in `site/app.js`), so they always get identical behavior and identical error messages.

## Run it

From the repo root:

```
python -m http.server 8080 --directory site
```

Then open http://localhost:8080.

(Alternative if you have Node.js: `npx serve site -l 8080`.)

All data is mock data held in memory. Reloading the page resets everything.

## Use the WebMCP tools

For local development in a recent Chrome version, enable `chrome://flags/#enable-webmcp-testing`, relaunch Chrome, and open the site. See [Chrome's WebMCP guide](https://developer.chrome.com/docs/ai/webmcp#local-webmcp) for setup details. If WebMCP is unavailable, the page still works as a normal booking site.

The site registers `search_rooms`, `get_room_details`, `book_room`, `list_my_bookings`, and `cancel_booking`. `search_rooms` returns room IDs for booking; `list_my_bookings` returns booking IDs for cancellation. Tool bookings and cancellations update the visible page immediately.

## File structure

```
.github/copilot-instructions.md  Project rules for Copilot
site/
  index.html                     Page skeleton
  styles.css                     Styling
  data.js                        Starting mock data (rooms + bookings, dates relative to today)
  app.js                         State + actions: searchRooms, getRoomDetails, bookRoom,
                                 listMyBookings, cancelBooking. No DOM code.
  ui.js                          Renders the page, calls app.js actions, re-renders on change
  tools.js                       Tool schemas and calls to the same app.js actions
  webmcp.js                      Registers the tools with supported browsers
scenarios/scenarios.json         Role-play test cases for agents
agent/README.md                  Placeholder for the Copilot SDK scenario runner
tests/tools.test.mjs             Checks tool behavior using Node's built-in test runner
```

Run the tool tests from the repo root with `node --test` (Node.js 22.7 or later).

## Booking rules

- Bookable 08:00–18:00 local time, in 30-minute steps
- No bookings in the past, no overlaps, end after start, maximum 4 hours
- Number of people can't exceed room capacity
- If a request needs video or a whiteboard, both search and booking require the room to have that feature. Callers must pass the requirement when booking, not just when searching.
- Error messages say what was wrong and how to fix it

## Phases

- [ ] 0. Harness setup
- [x] 1. Human site
- [x] 2. WebMCP tools
- [ ] 3. Explorer check
- [ ] 4. Role-play with Copilot + Chrome DevTools MCP
- [ ] 5. Tune
- [ ] Later: Copilot SDK runner
