# TaskBridge

**A micro-task marketplace that connects university students with real company tasks.**

Companies post small paid tasks. Students apply, do the work and get paid through Stripe.
Every finished task is added to the student's portfolio by AI.

> Masterpiece project, Orange Coding Academy (Full Stack Web Development), 2026.

![TaskBridge landing page](docs/screenshots/landing.png)

---

## Contents

- [How it works](#how-it-works)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Demo accounts](#demo-accounts)
- [Stripe setup](#stripe-setup)
- [Task statuses](#task-statuses)
- [Running the tests](#running-the-tests)

---

## How it works

```
Company posts a task  ->  Student applies  ->  Company accepts one student
        ->  Student sends the work  ->  Company reviews it (AI helps)
        ->  Company approves and pays (Stripe Checkout)
        ->  Admin sends the student's share (Stripe Connect)
        ->  Task is completed and added to the student's portfolio
```

There are three kinds of users:

| User | What they do |
|---|---|
| **Student (member)** | Finds tasks, applies, sends work, builds a portfolio, gets paid |
| **Company** | Posts tasks, chooses students, reviews work, pays |
| **Admin** | Manages users, companies, categories, skills and settings, and sends the payouts |

---

## Features

### Student
- **Dashboard**: a "What to do now" card, the next deadline with a live countdown, active tasks, completion %, applications, money earned, and 3 AI-matched tasks.
- **Find tasks**: filter by category and skill, sort by newest or oldest. Tasks whose deadline has passed are hidden.
- **Apply**: the student's info and portfolio are attached automatically. The student adds a cover letter, how they will solve the task, and extra links.
- **My applications**: edit or delete an application while it is pending. The company is notified.
- **My tasks**: cards coloured by time left (green more than 24h, orange less than 24h). A red alert shows when the company asks for changes.
- **Task page**: an **AI plan** (steps and a schedule by days or hours), downloadable as PDF, plus the task itself as PDF.
- **Portfolio**: built and updated by AI when a task is completed. Animated design, editable, downloadable as PDF, with a public link.
- **Trainings**: browse free training opportunities from companies and apply. When the company marks the training as finished, it is added to the portfolio.
- **Profile**: info, photo, skills, password, payments history and the Stripe payout account.
- **Notifications** for everything the company or admin does.
- **Messages**: ask a company about a task before or while working on it ("Ask the company"), and write to the admin team for help.

### Company
- Dashboard with charts, tasks, applications, reviews and payments.
- Create, edit or delete tasks while they are draft or open and nobody is accepted.
- Accept or reject applications.
- Review submitted work with an **AI review** that reads code, zip, docx, pdf, images and GitHub links.
- Approve and pay with **Stripe Checkout**, or ask for changes.
- **Trainings**: post free training opportunities (on-site, remote or hybrid), accept or reject students, and mark a training as finished.
- **Messages**: answer students' questions, write to students who worked on its tasks, and ask the admin (for example for a new category).

### Admin
- Dashboard with platform statistics.
- Manage members, companies, tasks, applications, trainings, categories and skills.
- Commission settings.
- **Pay student**: sends the student's share to their Stripe account.
- **Messages**: answer companies and students, or start a conversation with anyone.

### Everywhere
- **Light and dark mode**: one button switches the whole site, and the choice is remembered.
- Responsive design for mobile, tablet and desktop.
- Pagination on every list.

---

## Screenshots

### Student

| Dashboard | Dark mode |
|---|---|
| ![Student dashboard](docs/screenshots/member-dashboard.png) | ![Student dashboard in dark mode](docs/screenshots/member-dashboard-dark.png) |

| My tasks | My applications |
|---|---|
| ![My tasks](docs/screenshots/member-tasks.png) | ![My applications](docs/screenshots/member-applications.png) |

| Portfolio | Find tasks |
|---|---|
| ![Portfolio](docs/screenshots/member-portfolio.png) | ![Public tasks page](docs/screenshots/public-tasks.png) |

### Company and admin

| Company dashboard | Admin dashboard |
|---|---|
| ![Company dashboard](docs/screenshots/company-dashboard.png) | ![Admin dashboard](docs/screenshots/admin-dashboard.png) |

| Admin payments | Mobile |
|---|---|
| ![Admin payments](docs/screenshots/admin-payments.png) | <img src="docs/screenshots/mobile-dashboard.png" alt="Student dashboard on mobile" width="260"> |

---

## Tech stack

| Part | Technology |
|---|---|
| Backend | Laravel 12 (REST API), Laravel Sanctum (tokens), MySQL |
| Frontend | React 19, Vite, React Router, Axios |
| UI | Plain CSS with light/dark themes, Lucide icons, Chart.js, GSAP (landing page) |
| AI | Google Gemini (`gemini-3.5-flash-lite`): work review, task plan, task matching, portfolio |
| Payments | Stripe Checkout (companies pay) and Stripe Connect (students get paid) |
| PDF | html2pdf.js (made in the browser) |

---

## Project structure

```
Masterpiece2/
├── backend/                      Laravel API
│   ├── app/
│   │   ├── Http/Controllers/Api/
│   │   │   ├── Admin/            admin pages
│   │   │   ├── Company/          company pages
│   │   │   ├── Member/           student pages
│   │   │   └── PublicController  public tasks and portfolio
│   │   ├── Models/               User, Task, Application, Payment, Portfolio ...
│   │   ├── Services/             Stripe, Gemini, AI review, task plan, portfolio, payouts
│   │   └── Support/              TaskPresenter (the JSON shape of a task)
│   ├── database/
│   │   ├── migrations/
│   │   └── seeders/              demo data (companies, students, tasks, payments ...)
│   ├── docs/API.md               every API endpoint
│   ├── routes/api.php
│   └── tests/Feature/            85 tests
├── frontend/                     React app
│   └── src/
│       ├── components/           shared parts (Modal, Badge, Countdown, PDF ...)
│       ├── layouts/              Admin, Company, Member and Public layouts
│       ├── pages/
│       │   ├── admin/
│       │   ├── company/
│       │   ├── member/
│       │   ├── public/
│       │   ├── auth/
│       │   └── landing/
│       └── styles/               CSS files (theme.css = dark mode)
└── docs/screenshots/             the images of this README
```

---

## Getting started

### Requirements

- PHP 8.2+ and Composer
- MySQL (XAMPP works)
- Node.js 20+ and npm

### 1. Backend

```bash
cd backend
composer install
cp .env.example .env          # on Windows PowerShell: copy .env.example .env
php artisan key:generate
```

Open `backend/.env` and set your database, for example:

```env
DB_DATABASE=masterpiece2
DB_USERNAME=root
DB_PASSWORD=
```

Create that database in MySQL (phpMyAdmin), then:

```bash
php artisan migrate --seed    # tables + demo data
php artisan storage:link      # profile photos and task files
php artisan serve             # http://127.0.0.1:8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

The frontend talks to `http://127.0.0.1:8000/api` by default. To change it, create `frontend/.env` with `VITE_API_URL=...`.

### 3. Optional keys (`backend/.env`)

| Key | What it is for |
|---|---|
| `GEMINI_API_KEY` | AI review, AI task plan, task matching and the AI portfolio. Get a key from Google AI Studio. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `STRIPE_SECRET` | Payments (a test key from the Stripe dashboard). See [Stripe setup](#stripe-setup). |
| `STRIPE_CONNECT_COUNTRY` | Optional. The country of the student accounts (default: the country of your Stripe account). |

Without these keys the site still works. The AI buttons and payments show a clear "not set up" message.

---

## Demo accounts

After `php artisan migrate --seed`:

| Role | Email | Password | Login page |
|---|---|---|---|
| Admin | `admin@masterpiece.com` | `Admin@12345` | `/admin/login` |
| Company | `hello@nabd-digital.example` | `Password@123` | `/login` |
| Student | `saif.smadi20@student.taskbridge.test` | `Password@123` | `/login` |
| Student | `lina.haddad1@student.taskbridge.test` | `Password@123` | `/login` |

Every demo student uses `...@student.taskbridge.test` with the password `Password@123`.
The demo data is linked together: students get tasks that fit their major, every paid task has a payment, and every completed task is in its student's portfolio.

---

## Stripe setup

Everything below is in **test mode** (no real money).

1. **API key**: in the Stripe dashboard go to *Developers → API keys* and copy the secret key (`sk_test_...`) into `STRIPE_SECRET`.
   If you use a restricted key (`rk_test_...`), it needs write access to Checkout Sessions, Accounts v2 (with Recipient Configuration), Account Links, Login Links and Transfers, and read access to PaymentIntents, Charges and Balance.
2. **Connect**: open *Connect* in the dashboard and finish *Get started*.
   In *Settings → Connect → Platform profile* choose **Separate charges and transfers**, the **platform** responsible for losses, and the **Express** dashboard.
3. **Student**: on *Profile & payments* click **Connect Stripe** and finish the Stripe page. In test mode, click **Use test data**.
4. **Company**: approves the work and pays with the test card `4242 4242 4242 4242` (any future date, any CVC).
5. **Admin**: on *Payments* clicks **Pay student**. The student's share (the amount minus the commission) goes to the student's Stripe account.

Card numbers and bank details are entered only on Stripe's own pages. TaskBridge never stores them.

---

## Task statuses

| Status | Meaning |
|---|---|
| `draft` | Saved by the company, not public yet |
| `open` | Students can apply (until the end of the deadline day) |
| `in_progress` | A student was accepted and is working |
| `under_review` | The student sent the work |
| `changes_requested` | The company asked for changes |
| `awaiting_admin_approval` | The company approved and paid. Waiting for the admin to pay the student |
| `completed` | The student got paid. The task is in the portfolio |
| `cancelled` | Cancelled by the company or the admin |

### Training applications

| Status | Meaning |
|---|---|
| `pending` | The company has not answered yet (the student can still delete it) |
| `accepted` | The company accepted the student. The student sees the company email |
| `completed` | The student finished the training. It is added to the portfolio |
| `rejected` | The company chose other students |

---

## Running the tests

```bash
cd backend
php artisan test
```

The tests use fake answers for Stripe, Gemini and GitHub, so they need no keys and no internet.

---

## Author

**Besan Nazzal**, Full Stack Web Development trainee at Orange Coding Academy.
GitHub: [@BesanNazzal](https://github.com/BesanNazzal)
