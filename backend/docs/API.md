# TaskBridge REST API

Base URL: `http://127.0.0.1:8000/api` · Format: JSON · Auth: Laravel Sanctum API tokens (`Authorization: Bearer <token>`)

## Conventions

**Success**
```json
{ "success": true, "message": "Category created successfully.", "data": {} }
```

**Error / validation**
```json
{ "success": false, "message": "Validation failed.", "errors": { "name": ["The name field is required."] } }
```

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 401 | Not signed in / session expired |
| 403 | Wrong role or suspended account |
| 404 | Resource not found |
| 409 | Business rule conflict (e.g. category in use, payout not allowed) |
| 422 | Validation error |
| 429 | Too many requests (login: 5 per minute per email + IP) |
| 500 | Unexpected server error |

**Paginated lists** return:
```json
{ "data": { "items": [ ... ], "meta": { "current_page": 1, "last_page": 7, "per_page": 10, "total": 61, "from": 1, "to": 10 }, "stats": { ... }, "filters": { ... } } }
```
Common query parameters: `page`, `per_page` (5–50), `search`, `sort`.

**Calling the API from the frontend:** the frontend is a separate React app (folder `frontend`). After login it stores the returned token and sends it on every request:

```js
fetch('http://127.0.0.1:8000/api/admin/members?page=1', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
});
```

`frontend/src/api/client.js` does this for you (`api.get / post / put / patch / delete`). CORS is enabled for `/api/*`.

---

## Public

| Method | Endpoint | Description |
|---|---|---|
| GET | `/categories` | Active categories only: `id, name, slug, description, open_tasks_count` |
| GET | `/commission-rules` | Active rules + server-calculated examples + currency |
| POST | `/auth/register` | Register a student (`role=member`) or company (`role=company`). Multipart for the optional `company_logo` |
| POST | `/auth/login` | `email`, `password`, `remember` → `{ token, token_type: "Bearer", expires_at, user }` (token lives 1 day, 30 days with `remember`). Students and companies only; admins get 403 |
| POST | `/auth/admin/login` | Same as `/auth/login`, for administrators only (other roles get 403) |
| POST | `/auth/logout` | Revokes the token used for the request |
| GET | `/auth/me` | Current user incl. `account_state` (`admin`, `member_active`, `company_pending`, `company_approved`, `company_rejected`) and platform `currency` |

**Register fields**
- All: `role`, `first_name`, `last_name`, `email`, `phone`, `password`, `password_confirmation` (min 8, letters + numbers)
- Student: `university?`, `major?`, `graduation_year?`
- Company: `company_name`, `company_industry`, `company_website?`, `company_description` (20–2000), `company_logo?` (jpg/png/webp ≤ 2 MB), `commission_acknowledged` (must be accepted)

Students are created `active/approved`; companies are created `active/pending`. The response also contains a `token`, so the user is signed in immediately.

---

## Admin (requires `auth:sanctum` + active account + `role:admin`)

### Dashboard
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/overview?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` | Reports for the period: new members, companies and tasks, commission revenue, growth vs the previous period of the same length, sparklines; plus current to-do counts |
| GET | `/admin/dashboard/charts?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` | Financial series, applications over time and tasks by category for the period (grouped by day up to 31 days, by week up to 6 months, otherwise by month) |

Without dates, both dashboard endpoints use the last 30 days. An end date before the start date returns 422.

### Members (role = member)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/members` | Filters: `search` (name/email), `status` (active/suspended), `university`, `sort` (newest/oldest/name) |
| POST | `/admin/members` | Add a member. Body: `first_name, last_name, email, phone, university?, major?, graduation_year?, bio?, status, password` |
| GET | `/admin/members/{id}` | Profile, skills, portfolio, applications, assigned/completed tasks, earnings |
| PUT | `/admin/members/{id}` | Edit a member (same body, `password` optional) |
| PATCH | `/admin/members/{id}/status` | `{ "status": "suspended" \| "active" }` — suspension revokes all of the member's tokens |

### Companies (role = company)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/companies` | Filters: `search` (company/email), `industry`, `approval` (pending/approved/rejected), `status`, `sort` |
| POST | `/admin/companies` | Add a company (form-data). Body: `company_name, company_industry, company_website?, company_description, company_logo?, first_name, last_name, email, phone, approval_status, status, password` |
| GET | `/admin/companies/{id}` | Details + tasks, completed tasks, applications received, payments made |
| PUT | `/admin/companies/{id}` | Edit a company (same body, `password` optional; with a logo send POST + `_method=PUT`) |
| PATCH | `/admin/companies/{id}/approval` | `{ "approval_status": "approved" \| "rejected" }` |
| PATCH | `/admin/companies/{id}/status` | `{ "status": "suspended" \| "active" }` |

### Categories
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/categories` | Filters: `search`, `status` (active/inactive), `sort` (name/newest/oldest/tasks) |
| POST | `/admin/categories` | `name` (unique), `description?`, `is_active` — slug generated automatically |
| GET | `/admin/categories/{id}` | One category with `tasks_count` |
| PUT | `/admin/categories/{id}` | Same fields as create |
| DELETE | `/admin/categories/{id}` | 409 if used by any task (deactivate instead) |

### Skills
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/skills` | Filters: `search`, `category` (skill category), `sort` |
| POST | `/admin/skills` | `name` (unique), `category?` — slug generated automatically |
| GET | `/admin/skills/{id}` | Includes `references: { tasks, portfolios }` |
| PUT | `/admin/skills/{id}` | Same fields as create |
| DELETE | `/admin/skills/{id}` | 409 while referenced in `tasks.required_skills` or `portfolios.skills` |

### Tasks (read-only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/tasks` | Filters: `search` (title), `company_id`, `category_id`, `status`, `budget_min`, `budget_max`, `deadline_from`, `deadline_to`, `sort` (newest/oldest/budget_high/budget_low/deadline) |
| GET | `/admin/tasks/{id}` | Full details; skill IDs resolved to names; company, student and payment info |

### Applications (read-only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/applications` | Filters: `search` (student/task), `company_id` (through the task), `task_id`, `status`, `date_from`, `date_to` |
| GET | `/admin/applications/{id}` | Student, task, company, cover letter, proposed solution, feedback |

### Payments
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/payments` | Filters: `search` (task/student), `company_id`, `status`, `date_from`, `date_to`, `amount_min`, `amount_max`, `sort` |
| GET | `/admin/payments/summary` | Cards (gross received, commission revenue, outstanding/completed payouts, pending company payments) + 6-month charts + top companies |
| GET | `/admin/payments/{id}` | Financial breakdown, applied percentage, timestamps |
| POST | `/admin/payments/{id}/payout` | Sends the student's share with Stripe Connect (a transfer to the student's Stripe account). Only `received` payments and only when the student connected Stripe. The payment becomes `paid`, the task `completed`, the student is notified and the AI adds the task to the portfolio. 409 if not allowed, 503 until Stripe is set up |

### Settings
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/settings/profile` | Signed-in admin profile |
| PUT | `/admin/settings/profile` | `first_name`, `last_name`, `name?`, `email`, `phone?`, `avatar?` (multipart: send as POST with `_method=PUT`), `remove_avatar?` |
| PUT | `/admin/settings/password` | `current_password`, `password`, `password_confirmation` — other devices' tokens are revoked |
| GET | `/admin/settings/commissions` | All rules + examples |
| PUT | `/admin/settings/commissions` | `{ "rules": [ { "id?", "name", "min_amount", "max_amount|null", "percentage", "is_active" } ] }` — replaces the rule set; validated for gaps/overlaps; affects future payments only |

## Company area

All routes below need a company token (`auth:sanctum`, `active`, `role:company`). Lists accept `?page=` and `?per_page=` and return `{ items, meta }`.

| Method | URL | What it does |
|---|---|---|
| GET | `/company/dashboard?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` | Stats, money totals, charts, completion rate, top members and quick action counts for the dates (default: last 30 days) |
| GET | `/company/tasks?status=&search=` | The company's tasks + `counts` per status |
| GET | `/company/tasks/options` | Categories and skills for the new task form |
| POST | `/company/tasks` | Publish a task (approved companies only, otherwise 403). Body: `title, category_id, description, requirements, expected_deliverables, budget, deadline, estimated_days?, required_skills[]?, required_tools[]?, programming_languages[]?, workflow_instructions?, coding_example?, status (open\|draft)` |
| GET | `/company/tasks/{id}` | One task (with `can_edit`) |
| PUT | `/company/tasks/{id}` | Edit a task (same body). 409 unless the task is open/draft and no application was accepted |
| DELETE | `/company/tasks/{id}` | Delete a task. Same rule as editing (409 otherwise). Students who applied are notified |
| GET | `/company/applications?status=&task_id=&search=` | Applications to the company's tasks + `counts` |
| GET | `/company/applications/{id}` | One application |
| POST | `/company/applications/{id}/accept` | Body `{ feedback? }`. Assigns the student, task becomes `in_progress`, other pending applications are rejected |
| POST | `/company/applications/{id}/reject` | Body `{ feedback? }` |
| GET | `/company/reviews?status=submitted\|revision_requested\|completed` | Work sent by students (`submitted` = under review) |
| GET | `/company/reviews/{taskId}` | Task requirements, the student's work and the AI result |
| POST | `/company/reviews/{taskId}/analyze` | Google Gemini checks everything the student sent (description, code files, files inside .zip, .docx text, PDF files, images, public GitHub repository) against the requirements and returns a 0-100 score, a check for each requirement and the list of files it read. 503 if `GEMINI_API_KEY` is missing |
| POST | `/company/reviews/{taskId}/changes` | Body `{ feedback }` (min 10 chars). Task becomes `revision_requested` |
| POST | `/company/reviews/{taskId}/pay` | Returns `{ checkout_url }`, a Stripe Checkout page. 503 if `STRIPE_SECRET` is missing |
| GET | `/company/payments?status=paid\|awaiting_payment\|in_progress` | Tasks with their amount and payment status + `summary` totals |
| POST | `/company/payments/confirm` | Body `{ session_id }`. Checks the Stripe session, completes the task and saves the payment (safe to call twice) |
| GET / PUT | `/company/account` | Company details. PUT is form-data (`logo` file, `remove_logo`), sent as POST + `_method=PUT` |
| PUT | `/company/account/password` | Body `{ current_password, password, password_confirmation }` |

## Task statuses (the same in the database, the API and the website)

| Status | Meaning |
|---|---|
| `draft` | The company saved the task but did not publish it |
| `open` | Published, students can apply |
| `in_progress` | The company accepted a student, the student is working |
| `under_review` | The student sent the work, the company is checking it |
| `changes_requested` | The company sent the work back to the student |
| `awaiting_admin_approval` | The company approved the work and paid with Stripe (the money is in the admin account) |
| `completed` | The admin sent the student's share with Stripe Connect |
| `cancelled` | The task was stopped |

## Public tasks and portfolios (no login)

| Method | URL | What it does |
|---|---|---|
| GET | `/tasks?search=&category_id=&skill=&sort=newest\|oldest&page=` | Open tasks from all companies (9 per page) |
| GET | `/tasks/filters` | Categories and skills for the filters |
| GET | `/tasks/{slug}` | One open task |
| GET | `/portfolios/{slug}` | A student's public portfolio |

## Member (student) area

Needs a member token (`auth:sanctum`, `active`, `role:member`).

| Method | URL | What it does |
|---|---|---|
| GET | `/member/dashboard` | Active tasks, completion %, applications by status, next deadline, money (earned / waiting admin / under review), 3 matching tasks (AI) and the portfolio |
| GET | `/member/tasks?status=` | My active tasks (`in_progress`, `changes_requested`, `under_review`) with the time left |
| GET | `/member/tasks/{id}` | One of my tasks with everything about it and the saved AI plan |
| POST | `/member/tasks/{id}/plan` | The AI makes a plan (steps + schedule by days or hours). Saved in `tasks.student_plan` |
| POST | `/member/tasks/{id}/submit` | Form-data: `submission_description`, `submission_link?`, `files[]?` (up to 10 files, 20 MB each). Task becomes `under_review`, the company is notified |
| GET | `/member/apply/{taskId}` | The apply form: the task, my saved information and my portfolio |
| POST | `/member/applications` | `{ task_id, cover_letter, proposed_solution, extra_links[] }`. The company is notified |
| GET | `/member/applications?status=` | My applications + `counts` |
| PUT | `/member/applications/{id}` | Edit (only `pending`). The company is notified |
| DELETE | `/member/applications/{id}` | Delete (only `pending`). The company is notified |
| GET / PUT | `/member/profile` | My information and skills (PUT is form-data because of `avatar`) |
| PUT | `/member/profile/password` | `{ current_password, password, password_confirmation }` |
| GET | `/member/payments` | Money for my tasks (`received` = waiting for the admin, `paid` = sent to me) + `summary` |
| POST | `/member/payout/connect` | Creates my Stripe Connect account and returns `{ url }` of the Stripe setup page |
| GET | `/member/payout/status` | `{ stripe_enabled, connected, ready }` |
| POST | `/member/payout/dashboard` | `{ url }` of my Stripe dashboard |
| GET / PUT | `/member/portfolio` | My portfolio (headline, summary, skills, links, projects). The AI adds a project every time a task becomes `completed` |

## Trainings (free training / internship opportunities)

Companies post trainings; they are shown to students right away. Trainings are unpaid.
A training is open while `status = open` and the last day to apply (`deadline`) has not passed.
When all `seats` are taken, the training closes by itself.

Training application statuses: `pending` → `accepted` → `completed` (added to the student's portfolio), or `pending` → `rejected`.

| Method | URL | Who | What it does |
|---|---|---|---|
| GET | `/trainings?search=&category_id=&mode=onsite\|remote\|hybrid&sort=&page=` | anyone | Open trainings (9 per page) |
| GET | `/trainings/filters` | anyone | Categories and modes for the filters |
| GET | `/trainings/{slug}` | anyone | One open training |
| GET | `/member/trainings/{id}/apply` | student | The apply form: training + my information + my portfolio |
| POST | `/member/trainings/{id}/apply` | student | `{ cover_letter, links[] }`. The company is notified |
| GET | `/member/training-applications?status=` | student | My training applications + `counts`. `company_email` is shown after I am accepted |
| DELETE | `/member/training-applications/{id}` | student | Delete (only `pending`). The company is notified |
| GET | `/company/trainings?status=&search=` | company | My trainings + `stats` |
| POST | `/company/trainings` | company | `{ title, category_id?, description, what_you_will_learn?, requirements?, skills[], mode, location (not for remote), duration_weeks, start_date?, deadline, seats }` |
| GET | `/company/trainings/{id}` | company | One training + the students who applied |
| PUT | `/company/trainings/{id}` | company | Edit (also `status: open\|closed`) |
| DELETE | `/company/trainings/{id}` | company | Delete (only if nobody was accepted) |
| POST | `/company/training-applications/{id}/accept` | company | `{ note? }`. The student is notified with the company email |
| POST | `/company/training-applications/{id}/reject` | company | `{ note? }`. The student is notified |
| POST | `/company/training-applications/{id}/complete` | company | `{ note? }`. The training goes to the student's portfolio (no AI needed) |
| GET | `/admin/trainings?search=&status=` | admin | Every training + `stats` |
| GET | `/admin/trainings/{id}` | admin | One training + applicants |
| PATCH | `/admin/trainings/{id}/status` | admin | `{ status: open\|closed }`. The company is notified |
| DELETE | `/admin/trainings/{id}` | admin | Delete. The company is notified |

## Notifications (any signed-in user)

| Method | URL | What it does |
|---|---|---|
| GET | `/notifications?filter=unread` | List + `unread_count` |
| GET | `/notifications/unread-count` | Number shown on the bell |
| PATCH | `/notifications/{id}/read` | Mark one as read |
| POST | `/notifications/read-all` | Mark all as read |

## Messages (any signed-in user)

Who can start a conversation: a student or company -> the admin team; a student -> a company (from one of its tasks);
a company -> a student who worked on one of its tasks; an admin -> any student or company. Both sides can reply.

| Method | URL | What it does |
|---|---|---|
| GET | `/messages?filter=unread&search=` | My conversations + `unread_count` |
| GET | `/messages/unread-count` | Number shown next to "Messages" |
| GET | `/messages/contacts?search=` | People I can write to (company: its students, admin: search) |
| POST | `/messages` | `to` ("admin" or a user id), `task_id`?, `subject` (needed without a task), `body` |
| GET | `/messages/{id}` | The conversation and its messages (marks it as read) |
| POST | `/messages/{id}/reply` | `body` |

## Stripe webhook

`POST /stripe/webhook` is called by Stripe (no token). The `Stripe-Signature` header is checked with `STRIPE_WEBHOOK_SECRET`. On `checkout.session.completed` the task is completed, the same as `/company/payments/confirm`.
