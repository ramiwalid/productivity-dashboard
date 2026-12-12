# Productivity dashboard

A personal dashboard for deadlines and job applications.

- **Dashboard:** the next two weeks at a glance, what's overdue and up next, and where your applications stand.
- **Calendar:** assignments, exams, projects, deliverables and events, as a month or a list.
- **Applications:** internships and full-time roles on a drag-and-drop board or in a sortable table. Paste a link to a job posting and the company, logo, role, location, pay and dates are filled in. Deadlines and interviews also appear on the calendar.

## Adding a job from its link

Works with LinkedIn, Greenhouse, Lever, Ashby, Oracle, iCIMS, SmartRecruiters, Workable and most company career sites. When the details come from the posting's own data, the application is saved right away. When they had to be worked out from the page title or the link, you get a filled-in form to check first.

Some sites turn apps away or need a sign-in: many Workday sites, Tesla, Indeed, Glassdoor and Handshake. For those, the app fills in what it can and keeps the link.

Links are opened from your computer, like a browser would, without any of your details. To find a logo, the app may also open the company's website, or ask Google's public icon service for the icon of that web address.

## Run it

You need Node 26. With [nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install      # reads .nvmrc
npm install
npm run dev      # http://localhost:3000
```

For everyday use, `npm run build` once and then `npm start` is faster.

## Your data

Everything is stored in `data/dashboard.db`, a SQLite file on your machine. Git ignores it, so it is never pushed. To back it up, stop the app and copy the file.

The app has no login and only accepts connections from your own computer. **Add authentication before hosting it anywhere public.** Hosting also needs a hosted database: see `.env.example`.

## Development

Next.js (App Router), React, TypeScript, Tailwind CSS, and Drizzle ORM on libSQL/SQLite.

| Path | What's there |
| --- | --- |
| `src/app` | One folder per page |
| `src/features` | The UI and server actions for tasks, applications and the calendar |
| `src/features/job-import` | Reading job postings. To support another site, add a reader to `sources.ts` or `employer-pages.ts` |
| `src/components` | Shared UI: navigation, dialogs, form fields |
| `src/lib` | Dates, agenda building, validation, and the lists of types and statuses |
| `src/db` | Database schema and queries |

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:generate` | Creates a migration after you edit `src/db/schema.ts` |
| `npm run db:migrate` | Applies migrations (also runs before `dev`, `build` and `start`) |

To add a feature, create a page in `src/app` and add it to the list in `src/components/top-bar.tsx`.
