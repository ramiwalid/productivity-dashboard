import { expect, test } from "vitest";
import { applicationInput, fieldErrors, profileInput, taskInput } from "./validation";

const task = {
  title: "Problem set",
  type: "assignment",
  context: "",
  dueDate: "2026-12-15",
  dueTime: "",
  priority: "medium",
  status: "todo",
  url: "",
  notes: "",
};
const application = {
  company: "Acme",
  role: "Engineer",
  type: "internship",
  status: "saved",
  location: "",
  salary: "",
  url: "",
  deadline: "",
  appliedDate: "",
  nextStep: "",
  nextStepDate: "",
  nextStepTime: "",
  notes: "",
};

test("empty optional fields become null", () => {
  expect(taskInput.parse(task)).toMatchObject({ context: null, dueTime: null, url: null });
  expect(applicationInput.parse(application)).toMatchObject({ deadline: null, nextStep: null });
});

test("links get https and can't run scripts", () => {
  expect(taskInput.parse({ ...task, url: "example.com/hw" }).url).toBe("https://example.com/hw");
  expect(taskInput.parse({ ...task, url: "http://example.com" }).url).toBe("http://example.com");
  expect(taskInput.safeParse({ ...task, url: "javascript:alert(1)" }).success).toBe(false);
  expect(taskInput.safeParse({ ...task, url: "not a link" }).success).toBe(false);
});

test("reports one message per invalid field", () => {
  const result = taskInput.safeParse({ ...task, title: "  ", dueDate: "", dueTime: "25:00" });
  expect(fieldErrors(result.error!)).toEqual({
    title: "Add a title",
    dueDate: "Enter a valid date",
    dueTime: "Enter a valid time",
  });
});

test("a next step needs a date", () => {
  const result = applicationInput.safeParse({ ...application, nextStep: "Phone screen" });
  expect(Object.keys(fieldErrors(result.error!))).toEqual(["nextStepDate"]);
});

test("imported postings can leave fields blank, and edits leave the import alone", () => {
  const imported = { company: "Acme", role: "Intern", type: "internship", status: "saved" };
  expect(applicationInput.parse({ ...imported, url: "", salary: null })).toMatchObject({
    salary: null,
    notes: null,
  });
  const edit = applicationInput.parse(application);
  expect(edit.description).toBeUndefined();
  expect(edit.logoId).toBeUndefined();
});

test("profile fields are optional but have to make sense", () => {
  const blank = Object.fromEntries(Object.keys(profileInput.shape).map((key) => [key, ""]));
  expect(Object.values(profileInput.parse(blank)).every((value) => value === null)).toBe(true);
  const result = profileInput.safeParse({ ...blank, email: "me", github: "javascript:alert(1)" });
  expect(Object.keys(fieldErrors(result.error!))).toEqual(["email", "github"]);
  expect(profileInput.parse({ ...blank, linkedin: "linkedin.com/in/me" }).linkedin).toBe(
    "https://linkedin.com/in/me",
  );
});
