import { afterEach, describe, expect, it, vi } from "vitest";
import { canvasOrigin } from "./address";
import { CanvasError, envAccess, fetchPlanner } from "./fetch";
import { type CanvasLink, planChanges } from "./merge";
import { type CanvasTask, courseName, readPlanner } from "./planner";

vi.mock("server-only", () => ({}));
vi.stubEnv("TZ", "America/New_York");

const ORIGIN = "https://school.instructure.com";
const NOW = new Date("2026-12-12T17:00:00Z");
const TODAY = "2026-12-12";

const raw = (values: object = {}) => ({
  plannable_type: "assignment",
  plannable_id: 7,
  plannable_date: "2026-12-18T04:59:59Z",
  html_url: "/courses/1/assignments/7",
  context_name: "FA26-CS375-Smith-MC",
  plannable: { title: "Assignment 5" },
  planner_override: null,
  submissions: { submitted: false, graded: false, excused: false, missing: false },
  ...values,
});
const read = (values?: object) => [...readPlanner([raw(values)], ORIGIN, NOW).values()][0];

describe("readPlanner", () => {
  it("turns an assignment into a task, due in local time", () => {
    expect(read()).toEqual({
      title: "Assignment 5",
      type: "assignment",
      context: "CS 375",
      dueDate: "2026-12-17",
      dueTime: "23:59",
      url: `${ORIGIN}/courses/1/assignments/7`,
      done: false,
    });
  });

  it("skips announcements and anything it can't read", () => {
    const items = [raw({ plannable_type: "announcement" }), raw({ plannable_date: null }), null, {}];
    expect(readPlanner(items, ORIGIN, NOW).size).toBe(0);
  });

  it.each([
    ["Project Final Report", "assignment", "project"],
    ["Final Demo", "assignment", "project"],
    ["Midterm 2", "assignment", "exam"],
    ["Final Exam", "quiz", "exam"],
    ["Practice Final Exam", "assignment", "assignment"],
    ["Q07 - NaiveBayes/PCA", "quiz", "quiz"],
    ["Guest lecture", "calendar_event", "event"],
  ])("files %j (%s) under %s", (title, kind, type) => {
    expect(read({ plannable_type: kind, plannable: { title } }).type).toBe(type);
  });

  it("knows what's finished", () => {
    const past = "2026-12-10T13:00:00Z";
    const done = (submissions: object | false, date?: string) =>
      read({ submissions, ...(date && { plannable_date: date }) }).done;
    expect(done({ submitted: true })).toBe(true);
    expect(done({ graded: true })).toBe(true);
    expect(done({ submitted: true, redo_request: true })).toBe(false);
    expect(done({ missing: true }, past)).toBe(false);
    // Nothing to hand in online, so once it has happened it's over.
    expect(done({ missing: false }, past)).toBe(true);
    expect(read({ planner_override: { marked_complete: true } }).done).toBe(true);
  });

  it("links to the assignment, never to a script", () => {
    expect(read({ html_url: "/courses/1/assignments/7/submissions/99" }).url).toBe(
      `${ORIGIN}/courses/1/assignments/7`,
    );
    expect(read({ html_url: "javascript:alert(1)" }).url).toBeNull();
  });
});

it.each([
  ["https://njit.instructure.com/courses/5?x=1", "https://njit.instructure.com"],
  [" canvas.school.edu ", "https://canvas.school.edu"],
  ["http://canvas.school.edu", null],
  ["javascript:alert(1)", null],
  ["https://localhost:3000", null],
  ["njit", null],
  ["", null],
])("reads the Canvas address in %j", (input, origin) => {
  expect(canvasOrigin(input)).toBe(origin);
});

it("shortens course names", () => {
  expect(courseName("FA26-CS351009 Introduction to Cybersecurity")).toBe("CS 351");
  expect(courseName("FA24-PHYS121A015 Physics II Lab")).toBe("PHYS 121A");
  expect(courseName("FA26 - YWCC Algorithm for Success Program")).toBe(
    "YWCC Algorithm for Success Program",
  );
  expect(courseName("World History")).toBe("World History");
});

describe("planChanges", () => {
  const item: CanvasTask = {
    title: "Essay",
    type: "assignment",
    context: "ENG 101",
    dueDate: "2026-12-20",
    dueTime: "23:59",
    url: null,
    done: false,
  };
  const link: CanvasLink = { id: "a", taskId: 1, synced: item };
  const task = { id: 1, status: "todo" as const, notes: null, url: null };
  const plan = (now: CanvasTask | null, tasks: Parameters<typeof planChanges>[2] = [task]) =>
    planChanges(new Map(now ? [["a", now]] : []), [link], tasks, TODAY);
  const nothing = { add: [], adopt: [], update: [], remove: [] };

  it("adds new items once", () => {
    expect(planChanges(new Map([["a", item]]), [], [], TODAY).add).toEqual([{ id: "a", item }]);
    expect(plan(item)).toEqual(nothing);
  });

  it("connects to a task you already added for the same page", () => {
    const url = `${ORIGIN}/courses/1/assignments/7`;
    const mine = [
      { ...task, id: 8, status: "done" as const, url },
      { ...task, id: 9, url: `${url}?module_item_id=3` },
    ];
    const result = planChanges(new Map([["a", { ...item, url }]]), [], mine, TODAY);
    expect(result.add).toEqual([]);
    expect(result.adopt[0].taskId).toBe(9);
  });

  it("applies only what changed in Canvas, so your own edits survive", () => {
    const extended = { ...item, dueDate: "2026-12-22" };
    expect(plan(extended).update[0].fields).toEqual({ dueDate: "2026-12-22" });
    expect(plan({ ...item, done: true }).update[0].fields).toEqual({ status: "done" });
    expect(plan(item, [{ ...task, status: "done" }])).toEqual(nothing);
  });

  it("doesn't bring back a task you deleted", () => {
    expect(plan(item, [])).toEqual(nothing);
    expect(plan({ ...item, title: "Essay 1" }, [])).toEqual(nothing);
  });

  it("removes upcoming work that was taken down, but not past work or your notes", () => {
    expect(plan(null).remove).toEqual([{ link, keepTask: false }]);
    expect(plan(null, [{ ...task, notes: "Ask about topic" }]).remove[0].keepTask).toBe(true);
    const past = { ...link, synced: { ...item, dueDate: "2026-12-01" } };
    expect(planChanges(new Map(), [past], [task], TODAY)).toEqual(nothing);
  });
});

describe("fetching", () => {
  afterEach(() => vi.restoreAllMocks());
  const config = { origin: ORIGIN, token: "secret" };
  const answer = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);
  const get = () => fetchPlanner(config, TODAY, TODAY);

  it("reads every page", async () => {
    const link = `<${ORIGIN}/api/v1/planner/items?page=2>; rel="next"`;
    const request = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(answer([1], { headers: { link } }))
      .mockResolvedValueOnce(answer([2]));
    expect(await get()).toEqual([1, 2]);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("never sends the token to another site", async () => {
    const link = '<https://evil.example/api>; rel="next"';
    const request = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(answer([1], { headers: { link } }));
    await expect(get()).rejects.toThrow(CanvasError);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("explains an expired token, and treats outages as temporary", async () => {
    const request = vi.spyOn(globalThis, "fetch");
    request.mockResolvedValueOnce(answer({}, { status: 401 }));
    await expect(get()).rejects.toMatchObject({ wrong: "token" });
    request.mockResolvedValueOnce(answer({}, { status: 503 }));
    await expect(get()).rejects.toMatchObject({ wrong: null });
    request.mockRejectedValueOnce(new TypeError("offline"));
    await expect(get()).rejects.toMatchObject({ wrong: null });
  });

  it("reads the settings", () => {
    vi.stubEnv("CANVAS_URL", "");
    vi.stubEnv("CANVAS_ACCESS_TOKEN", "");
    expect(envAccess()).toBeNull();
    vi.stubEnv("CANVAS_ACCESS_TOKEN", "t");
    expect(envAccess).toThrow("CANVAS_URL");
    vi.stubEnv("CANVAS_URL", "http://school.instructure.com");
    expect(envAccess).toThrow("CANVAS_URL");
    vi.stubEnv("CANVAS_URL", "https://school.instructure.com/courses/5 ");
    expect(envAccess()).toEqual({ origin: ORIGIN, token: "t" });
  });
});
