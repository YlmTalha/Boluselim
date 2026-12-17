# Bölüşelim

Shared expense tracker for housemates, trips and events. Group members add what they paid, the app splits each expense fairly (exact to the kuruş) and calculates the fewest bank transfers needed to settle up.

Web Programming – Fall 2026 · Final Project · Talha Yılmaz (230408032)

GitHub repository: https://github.com/YlmTalha/Boluselim

## Features

- **Accounts:** register and log in with e-mail and password, or with Google. The login is kept in an httpOnly cookie.
- **Profile:** name and bank details (account holder + Turkish IBAN, checked with the mod-97 rule; the bank name is read from the IBAN).
- **Groups:** four types (house, trip, event, other). Create a group, share its 8-character invite code, join with a code, leave a group.
- **Expenses:** add, edit and delete (only the person who added it). Choose who paid and who shares it; the amount is split equally to the kuruş, with a live preview of each share.
- **Month by month:** the group page lists the expenses of one month, each with a category icon, under a summary card (the month's total, your share and whether you get money back or owe) and a bar chart by category.
- **Settlement:** everyone's balance and the fewest transfers that settle it. A house settles month by month; a trip, event or other group settles once and is then closed. Settled months are locked; a forgotten expense dated in a settled month counts in the current month.
- **Payments:** the sender or the receiver marks a transfer as paid; only the receiver can take it back.
- **Turkish / English:** a TR / EN button in the top bar switches every text, date and money format. The choice is saved in the browser.
- **Empty states:** with no groups, no expenses in a month or nothing to transfer, the page shows a small drawing and what to do next.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 19 + Vite, React Router, Context API (login state and language), plain CSS |
| Back end | Node.js + Express 5 (ES modules) |
| Database | PostgreSQL 17 in Docker Compose, `pg` with parameterized queries, pgAdmin |
| Auth | bcrypt, JWT in an httpOnly cookie, Google Identity Services (ID token) |
| Tests | Node's built-in test runner (`node --test`) for the split and settlement maths |

## Running it locally

Needs Node.js 20+ and Docker.

The `.env` files are not in the repository. If they are already there (for example in the submitted zip), skip the two `cp .env.example .env` lines; otherwise those lines create them, and the example values work for local development.

```bash
# 1. Database and pgAdmin (http://localhost:5050)
docker compose up -d

# 2. API on http://localhost:3000
cd server
cp .env.example .env        # then set JWT_SECRET to a long random value
npm install
npm run db:init             # creates the 7 tables
npm run dev

# 3. Web app on http://localhost:5173 (in a second terminal)
cd client
cp .env.example .env        # VITE_GOOGLE_CLIENT_ID for the Google button
npm install
npm run dev
```

Run the tests with `cd server && npm test`.

## Project structure

```
boluselim/
├─ compose.yaml        PostgreSQL + pgAdmin
├─ pgadmin/            pgAdmin server list (the database is pre-registered)
├─ server/             Express REST API
│  ├─ sql/schema.sql   7 tables: users, groups, group_members, expenses,
│  │                   expense_participants, settlements, period_locks
│  ├─ src/routes/      auth, users, groups, expenses, settlement
│  ├─ src/split.js     equal split to the kuruş
│  ├─ src/settle.js    balances and fewest transfers
│  └─ test/            unit tests
└─ client/             React single-page app
   ├─ src/pages/       login, register, groups, group, settlement, profile
   ├─ src/components/  forms, expense list, category chart and icons, empty states
   ├─ src/i18n/        Turkish and English texts, language Context
   └─ src/auth/        login state (Context) and protected routes
```

## API

All routes are under `/api`. Everything except register, login and Google needs the login cookie; group routes answer 404 to non-members.

| Method | Path | What it does |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/google`, `/auth/logout` | sign up, log in, log out |
| GET | `/auth/me` | the logged-in user |
| GET / PATCH | `/users/me` | see / change your name and bank details |
| POST | `/groups` | create a group |
| POST | `/groups/join` | join with an invite code |
| GET | `/groups`, `/groups/:id` | your groups / one group with its members |
| DELETE | `/groups/:id/members/me` | leave a group |
| GET / POST | `/groups/:id/expenses` | list (`?period=2026-12`) / add expenses |
| PATCH / DELETE | `/groups/:id/expenses/:expenseId` | edit / delete an expense (creator only) |
| GET / POST | `/groups/:id/settlement` | see / settle a period (`?period=` for houses) |
| PATCH | `/groups/:id/settlement/transfers/:transferId` | mark a transfer as paid or not |

## How the money works

- Money is stored as whole kuruş (`150,50 ₺` → `15050`), so there are no rounding errors.
- An expense is split equally; leftover kuruş go one each to the first members (`100 ₺ / 3 → 33,34 + 33,33 + 33,33`).
- Balance = what you paid − your shares. The greedy method lets the biggest debtor pay the biggest creditor until everyone is at 0; with *n* people that needs at most *n − 1* transfers.
- Settling runs in one transaction and locks the group row, so an expense saved at the same moment cannot be missed.
