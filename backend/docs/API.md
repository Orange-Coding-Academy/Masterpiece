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

**Calling the API from the frontend:** the frontend is a separate folder of HTML/CSS/JS files. After login it stores the returned token and sends it on every request:

```js
fetch('http://127.0.0.1:8000/api/admin/members?page=1', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
});
```

`frontend/assets/js/api.js` does this for you (`TB.api.get / post / put / patch / delete`). CORS is enabled for `/api/*`.

---

## Public

| Method | Endpoint | Description |
|---|---|---|
| GET | `/categories` | Active categories only: `id, name, slug, description, open_tasks_count` |
| GET | `/commission-rules` | Active rules + server-calculated examples + currency |
| POST | `/auth/register` | Register a student (`role=member`) or company (`role=company`). Multipart for the optional `company_logo` |
| POST | `/auth/login` | `email`, `password`, `remember` → `{ token, token_type: "Bearer", expires_at, user }` (token lives 1 day, 30 days with `remember`) |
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
| GET | `/admin/overview` | KPIs, growth vs last month, 6-month sparklines, finance totals, pending companies |
| GET | `/admin/dashboard/charts?range=7d\|30d\|90d\|year` | Financial series, user growth, applications over time, task status, tasks by category, application status, company approvals |
| GET | `/admin/dashboard/activities` | Latest registrations, tasks, applications, received payments and payouts |

### Members (role = member)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/members` | Filters: `search` (name/email), `status` (active/suspended), `university`, `sort` (newest/oldest/name) |
| GET | `/admin/members/{id}` | Profile, skills, portfolio, applications, assigned/completed tasks, earnings |
| PATCH | `/admin/members/{id}/status` | `{ "status": "suspended" \| "active" }` — suspension revokes all of the member's tokens |

### Companies (role = company)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/companies` | Filters: `search` (company/email), `industry`, `approval` (pending/approved/rejected), `status`, `sort` |
| GET | `/admin/companies/{id}` | Details + tasks, completed tasks, applications received, payments made |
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
| POST | `/admin/payments/{id}/payout` | Demo payout. Only `received` payments; locks the row, checks the assigned student, sets `paid` + `paid_at`. 409 otherwise |
| POST | `/admin/payments/{id}/confirm-received` | **Demo only** — simulates the company paying a completed task: stores the current commission and sets `received` + `received_at` |

### Settings
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/settings/profile` | Signed-in admin profile |
| PUT | `/admin/settings/profile` | `first_name`, `last_name`, `name?`, `email`, `phone?`, `avatar?` (multipart: send as POST with `_method=PUT`), `remove_avatar?` |
| PUT | `/admin/settings/password` | `current_password`, `password`, `password_confirmation` — other devices' tokens are revoked |
| GET | `/admin/settings/commissions` | All rules + examples |
| PUT | `/admin/settings/commissions` | `{ "rules": [ { "id?", "name", "min_amount", "max_amount|null", "percentage", "is_active" } ] }` — replaces the rule set; validated for gaps/overlaps; affects future payments only |
