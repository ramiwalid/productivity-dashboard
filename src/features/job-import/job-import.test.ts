import { describe, expect, it, vi } from "vitest";
import { splitTitle } from "./company";
import {
  deadlineFromText,
  formatLocations,
  formatPay,
  jobType,
  payFromText,
  realDeadline,
  toDay,
} from "./details";
import { readEmployerPage } from "./employer-pages";
import { fetchPublic, isPrivateAddress } from "./fetch";
import { cleanJobUrl, detailsFromWorkdayUrl } from "./links";
import { readPage } from "./page";
import { htmlToText } from "./text";

vi.mock("server-only", () => ({}));

const TODAY = "2026-12-12";
const page = (head: string, body = "") => `<html><head>${head}</head><body>${body}</body></html>`;

describe("cleanJobUrl", () => {
  it.each([
    ["https://x.com/jobs/1?utm_source=a&gh_jid=5#apply", "https://x.com/jobs/1?gh_jid=5"],
    ["https://www.linkedin.com/jobs/search/?currentJobId=42&geoId=1", "https://www.linkedin.com/jobs/view/42"],
    ["https://www.linkedin.com/jobs/view/intern-at-acme-42?trk=x", "https://www.linkedin.com/jobs/view/42"],
    ["jobs.lever.co/acme/abc/apply?lever-source=x", "https://jobs.lever.co/acme/abc"],
    ["https://me:secret@x.com/a", "https://x.com/a"],
  ])("%s", (link, expected) => expect(cleanJobUrl(link)?.href).toBe(expected));

  it.each(["", "hello", "javascript:alert(1)", "file:///etc/passwd", "http://localhost:3000"])(
    "rejects %j",
    (link) => expect(cleanJobUrl(link)).toBeNull(),
  );
});

describe("private addresses", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
  ])("blocks %s", (address) => expect(isPrivateAddress(address)).toBe(true));

  it.each(["8.8.8.8", "172.32.0.1", "2606:4700::1111"])("allows %s", (address) =>
    expect(isPrivateAddress(address)).toBe(false),
  );

  it("never requests them, even after a redirect", async () => {
    const request = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(null, { status: 302, headers: { location: "http://192.168.1.1/admin" } }),
      );
    expect(await fetchPublic("http://127.0.0.1:3000/", "text/html")).toBeNull();
    expect(request).not.toHaveBeenCalled();
    expect(await fetchPublic("http://8.8.8.8/", "text/html")).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
    request.mockRestore();
  });
});

it("waits and tries again when a site is busy", async () => {
  const busy = () => new Response(null, { status: 429, headers: { "retry-after": "0" } });
  const request = vi.spyOn(globalThis, "fetch").mockImplementation(async () => busy());
  const onBusy = vi.fn();
  expect(await fetchPublic("http://8.8.8.8/", "text/html", onBusy)).toBeNull();
  expect(onBusy).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledTimes(3);
  request.mockResolvedValueOnce(busy()).mockResolvedValueOnce(new Response("hi"));
  expect((await fetchPublic("http://8.8.8.8/", "text/html"))?.body.toString()).toBe("hi");
  request.mockRestore();
});

describe("details", () => {
  it("trusts the title over the job board's label", () => {
    expect(jobType("Software Engineer Intern", "FULL_TIME")).toBe("internship");
    expect(jobType("Hardware Co-op", null)).toBe("co_op");
    expect(jobType("Internal Audit Analyst", "PART_TIME")).toBe("part_time");
  });

  it.each([
    ["Pay: $30.50 - $45 per hour", "$30.50–$45/hr"],
    ["$120 - $150K a year", "$120,000–$150,000/yr"],
    ["from $7,500 to $10,000 per month", "$7,500–$10,000/month"],
    ["We raised $20 to $30 million", null],
    ["A $500 to $600 stipend", null],
  ])("reads pay from %j", (text, expected) => expect(payFromText(text)).toBe(expected));

  it("fixes hourly rates labelled as yearly", () => {
    expect(formatPay(48.35, null, "USD", "YEAR")).toBe("$48.35/hr");
    expect(formatPay(50000, 60000, "EUR", "YEAR")).toBe("€50,000–€60,000/yr");
  });

  it("finds stated deadlines that haven't passed", () => {
    expect(deadlineFromText("Please apply by January 15th, 2027.", TODAY)).toBe("2027-01-15");
    expect(deadlineFromText("Apply by January 15, 2026.", TODAY)).toBeNull();
    expect(deadlineFromText("The program starts June 1, 2027.", TODAY)).toBeNull();
  });

  it("ignores expiry dates that were filled in automatically", () => {
    expect(realDeadline("2027-01-09", "2026-12-10", TODAY)).toBeNull();
    expect(realDeadline("2027-03-10", "2026-12-10", TODAY)).toBeNull();
    expect(realDeadline("2026-12-30", "2026-12-10", TODAY)).toBe("2026-12-30");
  });

  it("reads both date styles", () => {
    expect(toDay("2026-12-10T22:19:18Z")).toBe("2026-12-10");
    expect(toDay("Thu Dec 10 00:00:00 UTC 2026")).toBe("2026-12-10");
    expect(toDay("soon")).toBeNull();
  });

  it("shortens long lists of places", () => {
    expect(formatLocations(["A", "B", "A", "C", "D", "E"], false)).toBe("A; B; C and 2 more");
    expect(formatLocations(["Reston, VA,US"], true)).toBe("Reston, VA or remote");
    expect(formatLocations([], true)).toBe("Remote");
  });
});

describe("readPage", () => {
  const url = new URL("https://jobs.ashbyhq.com/acme/1");

  it("reads the standard job format", () => {
    const job = {
      "@type": "JobPosting",
      title: "Data Intern",
      hiringOrganization: { name: "Acme &amp; Co", sameAs: "acme.com", logo: "/logo.png" },
      jobLocation: { address: { addressLocality: "Austin", addressRegion: "TX", addressCountry: "US" } },
      baseSalary: { currency: "USD", value: { minValue: 30, maxValue: 40, unitText: "HOUR" } },
      datePosted: "2026-12-10",
      description: "&lt;p&gt;Hello&lt;/p&gt;&lt;ul&gt;&lt;li&gt;One&lt;/li&gt;&lt;/ul&gt;",
    };
    const html = page(`<script type="application/ld+json">${JSON.stringify(job)}</script>`);
    expect(readPage(html, url, TODAY)).toEqual({
      company: "Acme & Co",
      role: "Data Intern",
      type: "internship",
      location: "Austin, TX",
      salary: "$30–$40/hr",
      deadline: null,
      postedDate: "2026-12-10",
      description: "Hello\n• One",
      companySite: "https://acme.com",
      logoUrls: ["https://jobs.ashbyhq.com/logo.png"],
      reliable: true,
    });
  });

  it("asks for a check when only the title is known", () => {
    const result = readPage(page("<title>Data Intern | Acme Careers</title>"), url, TODAY);
    expect(result).toMatchObject({ role: "Data Intern", company: "Acme", reliable: false });
  });

  it("survives broken data", () => {
    const html = page('<script type="application/ld+json">{oops</script><title>Just a moment...</title>');
    expect(readPage(html, url, TODAY)).toMatchObject({ role: null, reliable: false });
  });
});

it("reads LinkedIn's header when the standard format is missing", () => {
  const html = page(
    "",
    `<section class="top-card-layout"><img data-delayed-url="https://media.licdn.com/a.png">
     <h1 class="top-card-layout__title">SWE Intern</h1><a class="topcard__org-name-link"> Acme </a>
     <span class="topcard__flavor--bullet"> Denver, CO </span>
     <span class="posted-time-ago__text"> 4 days ago </span></section>`,
  );
  const url = new URL("https://www.linkedin.com/jobs/view/42");
  expect(readEmployerPage(html, url, TODAY)).toMatchObject({
    role: "SWE Intern",
    company: "Acme",
    location: "Denver, CO",
    postedDate: "2026-12-08",
    logoUrls: ["https://media.licdn.com/a.png"],
    reliable: true,
  });
});

it("splits page titles into role and company", () => {
  const split = (title: string, host: string) => splitTitle(title, host, null);
  expect(split("Analyst, Risk - Acme", "boards.lever.co")).toEqual({ role: "Analyst, Risk", company: "Acme" });
  expect(split("Robotics Intern - Summer 2027", "careers.acme.com")).toEqual({
    role: "Robotics Intern - Summer 2027",
    company: "Acme",
  });
  expect(split("RF Intern | Remote", "x.lever.co").company).toBeNull();
});

it("reads what it can from a Workday link", () => {
  const url = new URL(
    "https://bose.wd1.myworkdayjobs.com/en-US/Bose_Careers/job/US-MA---Framingham/Audio-Intern---Summer-2027_R123-1",
  );
  expect(detailsFromWorkdayUrl(url)).toEqual({
    role: "Audio Intern - Summer 2027",
    place: "Framingham, MA",
    tenant: "bose",
    board: "Bose",
  });
});

it("keeps plain-text line breaks but not the ones in HTML source", () => {
  expect(htmlToText("One\nTwo")).toBe("One\nTwo");
  expect(htmlToText("<p>One\n two</p><script>bad()</script>")).toBe("One two");
});
