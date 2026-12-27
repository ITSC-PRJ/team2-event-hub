import { register } from "node:module";

register("./board-loader.mjs", import.meta.url);
await import("./event-view.mjs");
await import("./task-handoff.mjs");
