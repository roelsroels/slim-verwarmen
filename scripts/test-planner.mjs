// Run the actual browser script with a small DOM and controllable clock.
// Usage: node scripts/test-planner.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

process.env.TZ = "Europe/Amsterdam";
const source = await readFile(new URL("../dist/app.js", import.meta.url), "utf8");
const hour = 3_600_000;

function browser(at = "2026-12-03T10:30:00+01:00") {
  let now = Date.parse(at);
  let requests = 0;
  const elements = new Map();
  const intervals = [];
  const listeners = new Map();
  const element = (id) => {
    if (!elements.has(id)) {
      const classes = new Set();
      const properties = new Map();
      elements.set(id, {
        value: "", checked: false, hidden: true, textContent: "", innerHTML: "",
        parentElement: {}, dataset: {},
        style: {
          setProperty: (name, value) => properties.set(name, value),
          getPropertyValue: (name) => properties.get(name) || "",
        },
        classList: {
          add: (...names) => names.forEach((name) => classes.add(name)),
          remove: (...names) => names.forEach((name) => classes.delete(name)),
          contains: (name) => classes.has(name),
          toggle(name, force = !classes.has(name)) {
            if (force) classes.add(name); else classes.delete(name);
            return force;
          },
        },
        addEventListener() {},
        setAttribute(name, value) { this[name] = value; },
        removeAttribute(name) { delete this[name]; },
      });
    }
    return elements.get(id);
  };
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const document = {
    hidden: false,
    body: element("body"),
    getElementById: element,
    querySelector: element,
    addEventListener(name, callback) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(callback);
    },
  };
  const context = vm.createContext({
    document, Date: ClockDate, URL, URLSearchParams, console,
    location: { search: "", protocol: "https:", hostname: "example.test" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    // Keep network work pending: these tests exercise planning, without live APIs.
    fetch: () => { requests++; return new Promise(() => {}); },
    setInterval(callback, delay) { intervals.push({ callback, delay }); },
    setTimeout() {}, clearTimeout() {},
  });
  vm.runInContext(source, context, { filename: "dist/app.js" });
  return {
    element, document, intervals,
    run: (code) => vm.runInContext(code, context),
    moveTo: (at) => { now = typeof at === "number" ? at : Date.parse(at); },
    position: () => Number.parseFloat(element("timelineNow").style.getPropertyValue("--now-position")),
    requests: () => requests,
    visibility(hidden) {
      document.hidden = hidden;
      for (const callback of listeners.get("visibilitychange") || []) callback();
    },
  };
}

function close(actual, expected) {
  assert(Math.abs(actual - expected) < 1e-10, `Expected ${expected}, received ${actual}`);
}

test("positions Nu within the hour, including seconds and milliseconds", () => {
  const page = browser("2026-12-03T10:30:15.500+01:00");
  close(page.position(), (0.5 + 15.5 / 3600) / 24 * 100);
  assert.equal(page.element("timelineNow").hidden, false);
  assert.equal(page.element("timelineNowTime").textContent, "Nu 10:30");
  assert.equal(page.element("timelineNowTime").dateTime, "2026-12-03T09:30:15.500Z");
  page.moveTo("2026-12-03T10:45:00+01:00");
  page.run("updatePlannerNow()");
  close(page.position(), 0.75 / 24 * 100);
});

test("uses the rendered horizon until the planner is rendered again", () => {
  const page = browser("2026-12-03T10:30:00+01:00");
  const start = page.run("plannerStart");
  page.moveTo("2026-12-03T11:15:00+01:00");
  page.run("updatePlannerNow()");
  close(page.position(), 1.25 / 24 * 100);
  assert.equal(page.run("plannerStart"), start);
  page.run("renderPlanner()");
  close(page.position(), 0.25 / 24 * 100);
  assert.equal(page.run("plannerStart"), start + hour);
});

test("uses the actual number of available hourly slots", () => {
  const page = browser("2026-12-03T10:30:00+01:00");
  page.run(`forecast = {
    electricity: [{ time: new Date(plannerStart + 105 * 60000), price: 0.3 }],
    gas: [], weather: [{ time: new Date(plannerStart), value: 8 }]
  }; renderPlanner();`);
  assert.equal(page.run("plannerSlotCount"), 2);
  close(page.position(), 25);
  assert.equal(page.element("planningRange").textContent, "2 van 24 uur vooruit");
});

test("hides Nu when no hourly slots remain", () => {
  const page = browser();
  page.run(`forecast = {
    electricity: [{ time: new Date(plannerStart - 3600000), price: 0.3 }],
    gas: [], weather: [{ time: new Date(plannerStart), value: 8 }]
  }; renderPlanner();`);
  assert.equal(page.run("plannerSlotCount"), 0);
  assert.equal(page.element("timelineNow").hidden, true);
});

test("shows the start boundary and hides times before or at the end", () => {
  const page = browser();
  const start = page.run("plannerStart");
  page.moveTo(start);
  page.run("updatePlannerNow()");
  close(page.position(), 0);
  assert.equal(page.element("timelineNow").hidden, false);
  for (const at of [start - 1, start + 24 * hour, start + 25 * hour]) {
    page.moveTo(at);
    page.run("updatePlannerNow()");
    assert.equal(page.element("timelineNow").hidden, true);
  }
  page.moveTo(start + 24 * hour - 1);
  page.run("updatePlannerNow()");
  assert.equal(page.element("timelineNow").hidden, false);
  assert(page.position() < 100 && page.position() > 99.99);
});

test("moves during the session without rebuilding slots or fetching data", () => {
  const page = browser();
  const interval = page.intervals.find(({ delay }) => delay === 15_000);
  assert(interval, "A 15-second marker update must be registered");
  const requests = page.requests();
  const slots = page.element("strategyTimeline").innerHTML;
  page.moveTo("2026-12-03T10:31:00+01:00");
  interval.callback();
  close(page.position(), (31 / 60) / 24 * 100);
  assert.equal(page.element("timelineNowTime").textContent, "Nu 10:31");
  assert.equal(page.element("strategyTimeline").innerHTML, slots);
  assert.equal(page.requests(), requests);
});

test("refreshes the marker immediately on returning to the visible tab", () => {
  const page = browser();
  const requests = page.requests();
  page.visibility(true);
  page.moveTo("2026-12-03T10:32:00+01:00");
  page.visibility(false);
  close(page.position(), (32 / 60) / 24 * 100);
  assert.equal(page.element("timelineNowTime").textContent, "Nu 10:32");
  assert.equal(page.requests(), requests, "A short absence should not trigger a data refresh");
});

test("keeps chronological alignment across midnight", () => {
  const page = browser("2026-12-03T23:45:00+01:00");
  page.moveTo("2026-12-04T00:15:00+01:00");
  page.run("updatePlannerNow()");
  close(page.position(), 1.25 / 24 * 100);
  assert.equal(page.element("timelineNowTime").textContent, "Nu 00:15");
});

test("anchors the repeated autumn DST hour to its actual occurrence", () => {
  const page = browser("2026-10-25T02:30:00+01:00");
  assert.equal(page.run("new Date(plannerStart).toISOString()"), "2026-10-25T01:00:00.000Z");
  close(page.position(), 0.5 / 24 * 100);
});
