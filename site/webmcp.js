// Registers the site's tools with WebMCP when the browser supports it.

import { tools } from "./tools.js";

const modelContext = document.modelContext;

if (typeof modelContext?.registerTool === "function") {
  for (const tool of tools) {
    try {
      await modelContext.registerTool(tool);
    } catch (error) {
      console.error(`Could not register WebMCP tool "${tool.name}".`, error);
    }
  }
}
