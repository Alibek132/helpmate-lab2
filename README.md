# HelpMate - Labs 2, 4, 5 and 7

HelpMate is a student employment platform. Students can create profiles, search for jobs, apply and write messages. Employers can publish vacancies, review candidates and update application statuses.

Users can add an avatar in `/profile`; student avatars appear in the candidate catalog and profile. Employers can attach one photo when publishing or editing a vacancy; it appears in the vacancy list and detail page. JPEG, PNG and WebP files are resized in the browser before storage. The API accepts images up to roughly 450 KB and rejects other formats. Existing local and remote databases gain the new columns automatically.

Live site: <https://helpmate-lab2.vercel.app>

The published Express API uses one shared Turso database. Accounts, vacancies, student profiles, applications, messages, reviews and photos are stored on the server. Users sign in from another browser with the same email and password. Passwords are stored as bcrypt hashes. JWT sessions last eight hours and remain local to each signed-in browser.

There is no automatic browser-only fallback. A network or database error leaves the form on screen and displays an error. Data from the old browser demo is not automatically migrated. Existing demo users should register again. The local development server uses SQLite with `pnpm dev`.

Production requires `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `JWT_SECRET` in Vercel. Database credentials remain server-side and are not included in the client bundle. Environment changes require a new deployment.

## Lab 7: customer feedback

The `/reviews` page accepts a rating, written feedback and optional usability survey answers without sign-in. With a connected backend, responses are stored in the `reviews` SQL table and returned by `GET /api/reviews`. `POST /api/reviews` validates consent, lengths, role and ratings before inserting a response. Responses can be exported as CSV for analysis. Submissions require a successful server response and never fall back to browser storage.

Five demo vacancies and three fictional reviews are defined in `shared/demoContent.js` and published with `scripts/seed-demo-content.mjs`. The script is repeatable and only inserts records with unique demo markers. Demo vacancies are visibly labeled and do not represent real jobs or a responsive employer. Demo reviews are excluded from response counts, averages and CSV exports. They are not survey evidence. All submitted answers are publicly readable and the form asks for consent. Signed-in authors can delete their own reviews from another device. Guest authors receive a random deletion receipt saved only in the current browser. Only its SHA-256 hash is stored in the database, and it is never returned in the public list. Old anonymous reviews without a receipt cannot be assigned to an account by matching a name. The page filters by rating and role, supports sorting and a “mine only” view. CSV exports respect the selected filters and always exclude demo examples. The service does not verify the identity or uniqueness of participants, so the team must verify participant eligibility separately. The CSV contains exactly the available responses and identifies the storage mode.

`docs/LABS_CHECK_RU.txt` records the requirements and submission statuses checked in Teams, plus outstanding work.

The `lab7/` folder contains a questionnaire, an empty response table, an analysis template, a defense script and actual before/after screenshots of a preliminary usability change. Search results now show a count and a reset action in both catalogs. This change was made before collecting feedback.

The survey still needs 10-15 real participants. Do not present the empty template or the preliminary change as evidence that customer feedback has already been collected or analyzed.

## Technology stack

### Lab 4 Front-end

- React 19 for reusable UI components.
- Vite for development and production builds.
- React Router for 14 client-side routes.
- Native CSS with the Neumorphism reference from Dummy.my.
- Responsive layouts, dark system theme, loading, empty and error states.
- Controlled React forms, filtering, authentication state and interactive actions.

### Lab 5 Back-end

- Node.js and Express for the REST API.
- Turso (libSQL) for shared production storage and SQLite for local development.
- JSON Web Token for protected API routes.
- bcryptjs for password hashing.
- CRUD operations for jobs, student profiles and applications.
- Automated API tests with the built-in Node.js test runner.

## Quick start

Node.js 22 or newer is required because the project uses the built-in `node:sqlite` module.

```bash
pnpm install
pnpm dev
```

Open <http://localhost:5173>. The API runs at <http://localhost:3001/api>.

Other useful commands:

```bash
pnpm test
pnpm build
pnpm start
```

## Local development sample accounts

| Role | Email | Password |
|---|---|---|
| Student | `student@helpmate.kz` | `student123` |
| Employer | `employer@helpmate.kz` | `employer123` |

## Front-end routes

| Route | Purpose |
|---|---|
| `/` | Home page, dynamic statistics and project explanation |
| `/jobs` | Search and filter vacancies |
| `/jobs/:id` | Vacancy details and application form |
| `/students` | Search student profiles |
| `/students/:id` | Student profile details |
| `/post-job` | Create a vacancy |
| `/post-resume` | Create or update a student profile |
| `/login` | Login form |
| `/register` | Registration form |
| `/profile` | User dashboard |
| `/applications` | Applications and status management |
| `/messages` | Student and employer chat |
| `/reviews` | Public reviews, usability survey and CSV export |
| `/about` | Project architecture and lab explanation |

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check server and database connection |
| GET | `/api/stats` | Get platform statistics |
| POST | `/api/auth/register` | Create a user and hash the password |
| POST | `/api/auth/login` | Verify credentials and return JWT |
| GET | `/api/auth/me` | Get the current user |
| PUT | `/api/auth/me/avatar` | Add or remove the current user's avatar |
| GET, POST | `/api/jobs` | Read or create vacancies |
| GET, PUT, DELETE | `/api/jobs/:id` | Read, update or delete one vacancy |
| GET, POST | `/api/students` | Read or create student profiles |
| GET, PUT, DELETE | `/api/students/:id` | Read, update or delete one profile |
| GET, POST | `/api/applications` | Read or create applications |
| PUT, DELETE | `/api/applications/:id` | Change status or delete an application |
| GET | `/api/messages/contacts` | Get the current user’s conversations |
| GET | `/api/messages/contacts/:id` | Get the selected recipient |
| GET, POST | `/api/reviews` | Read or submit public feedback |
| DELETE | `/api/reviews/:id` | Delete an account-owned review or present its guest deletion receipt |
| GET, POST | `/api/messages` | Read or send messages |
| DELETE | `/api/messages/:id` | Delete a sent message |

## Database structure

Local development creates `database/helpmate.db` when the API starts. The published API connects to the shared Turso database through `server/remote-db.js`. Both use the table definitions in `server/schema.js`.

- `users`: account role, name, email, hashed password, city and avatar.
- `jobs`: employer, vacancy details, format, salary, requirements and optional photo.
- `student_profiles`: education, skills, availability and expected salary.
- `applications`: relation between a job and a student plus its status.
- `messages`: sender, receiver, text and creation time.
- `reviews`: ratings, written feedback, survey answers, account ownership or a hashed guest deletion receipt, and demo markers.

Foreign keys protect relations. `ON DELETE CASCADE` removes dependent data when its parent record is deleted. The email and the pair `job_id + student_id` are unique.

## Project structure

```text
src/
  components/       shared React components
  context/          authentication state
  pages/            route components
  api.js            communication with Express
server/
  middleware/       JWT authorization checks
  routes/           API routes grouped by resource
  app.js            Express configuration
  schema.js         table definitions and migrations
  db.js             local SQLite connection and local sample accounts
  remote-db.js      shared Turso connection
api/handler.js       Vercel API entry point
shared/              review filters, statistics and labeled demo content
tests/
  api.test.js        API and CRUD tests
public/              static images
style.css            shared design and responsive rules
```

## How the request works

1. A user fills a controlled React form.
2. `src/api.js` sends JSON to an API endpoint.
3. Express validates the request and JWT.
4. A route runs an SQL statement through the configured database adapter.
5. Turso in production or SQLite locally saves or reads the data.
6. Express returns JSON and React updates the visible state.

The published frontend sends requests to the API on the same Vercel domain. A failed request shows an error and does not report a successful save. Browser storage holds the current session token and private guest deletion receipts; accounts, jobs and reviews remain in the database.

## Lab defence checklist

1. Show filtering on `/jobs` and `/students`.
2. Log in as the employer and create a vacancy.
3. Log in as the student and apply to that vacancy.
4. Open `/applications` and explain the status field.
5. Send a message on `/messages`.
6. Open `/api/health` to show the running backend.
7. Run `pnpm test` to demonstrate API and CRUD tests.
8. Explain the React, API and database layers using `/about`.

## Design reference from Lab 2

The main reference is [Neumorphism](https://dummy.my/neumorphism) with an Education and Learning theme. The effect uses a light shadow at the top-left and a dark shadow at the bottom-right. `box-shadow: inset` creates pressed fields and active controls. The same responsive CSS and route structure were preserved during the React migration.
