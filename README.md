# WebMCP Room Booking Site

A small learning project for exploring [WebMCP](https://github.com/webmachinelearning/webmcp): a meeting room booking website that humans can use today, and that AI agents will be able to use in later phases through WebMCP tools.

The key idea: humans and agents share the **same actions** (in `site/app.js`), so they always get identical behavior and identical error messages.

## Run it

From the repo root:

```
python -m http.server 8080 --directory site
```

Then open http://localhost:8080.

(Alternative if you have Node.js: `npx serve site -l 8080`.)

All data is mock data held in memory. Reloading the page resets everything.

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
scenarios/scenarios.json         Role-play test cases for agents
agent/README.md                  Placeholder for the Copilot SDK scenario runner
```

Coming later: `site/tools.js` (WebMCP tool definitions that call the same app.js actions) and `site/webmcp.js` (the only file that touches the WebMCP API).

## Booking rules

- Bookable 08:00–18:00 local time, in 30-minute steps
- No bookings in the past, no overlaps, end after start, maximum 4 hours
- Number of people can't exceed room capacity
- If a request needs video or a whiteboard, both search and booking require the room to have that feature. Callers must pass the requirement when booking, not just when searching.
- Error messages say what was wrong and how to fix it

## Phases

- [ ] 0. Harness setup
- [x] 1. Human site
- [ ] 2. WebMCP tools
- [ ] 3. Explorer check
- [ ] 4. Role-play with Copilot + Chrome DevTools MCP
- [ ] 5. Tune
- [ ] Later: Copilot SDK runner
