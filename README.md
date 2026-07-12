# FinNest

A responsive multi-page expense tracking web application. Track daily expenses, view spending totals, analyze trends with charts, and export data — all secured with user authentication.

## Features

- User registration, login, and logout
- **Dashboard** — summary totals, recent expenses, spending charts
- **Expenses** — add, edit, delete, view, search, and filter expenses
- **Reports** — analytics, trend charts, CSV/PDF export
- Dark mode with persistent preference
- Fully responsive (mobile, tablet, desktop)
- User-specific data via Supabase Row Level Security

## Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript (vanilla)
- **Database & Auth:** Supabase (PostgreSQL + Supabase Auth)
- **Charts:** Chart.js
- **PDF Export:** jsPDF + AutoTable
- **Hosting:** Vercel / Netlify

## Project Structure

```
FinNest/
├── index.html          # Login / Register
├── dashboard.html      # Quick insights
├── expenses.html       # Expense management
├── reports.html        # Analytics & exports
├── css/
├── js/
│   ├── dashboard.js
│   ├── expenses.js
│   ├── reports.js
│   └── exports.js
└── supabase/schema.sql
```

## Setup

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor.
3. Copy your **Project URL** and **anon public key** from Project Settings → API.

### 2. Configure the App

```bash
cp js/config.example.js js/config.js
```

Edit `js/config.js` with your Supabase credentials.

### 3. open the application

```bash
Open the project using VS Code Live Server and access it in your browser.
```

Open `http://localhost:8080` and add the URL to Supabase Authentication → URL Configuration.

## Deploy to Vercel

1. Push to GitHub and import in Vercel.
2. Set environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`
3. Build command: `node scripts/generate-config.js`
4. Add your Vercel URL to Supabase auth settings.

## License

MIT
