# TaskBridge, Frontend (React)

The website: React + Vite. It talks to the Laravel API in `../backend` with **axios**.
Every page keeps its data in `useState`, loads it in `useEffect`, and sends the token like this:

```js
const token = localStorage.getItem('token')
const result = await axios.get(API_URL + '/company/tasks', {
  headers: { Authorization: `Bearer ${token}` },
})
```

## Run

```bash
npm install          # first time only
npm run dev          # opens http://localhost:5173
```

The backend must be running at the same time (`cd ../backend` then `php artisan serve`).
If the API runs on another address, change `VITE_API_URL` in `.env`.

## Folders

```
src/
├── App.jsx        all the routes (pages)
├── main.jsx       starts React
├── config.js      API_URL
├── utils.js       small helpers: formatMoney, formatDate, getErrorMessage...
├── components/    Modal, ConfirmBox, Toast, Pagination, Badge, Avatar, FileList, TagInput...
├── layouts/       AdminLayout and CompanyLayout (sidebar + header), AuthShell
├── pages/
│   ├── landing/   home page
│   ├── auth/      login, admin login, register, account
│   ├── admin/     dashboard, members, companies, categories, skills, tasks, applications, payments, settings
│   └── company/   dashboard, tasks, applications, reviews, payments, notifications, account
└── styles/        CSS
```

Icons come from `lucide-react`, for example `import { Plus } from 'lucide-react'` then `<Plus size={18} />`.
