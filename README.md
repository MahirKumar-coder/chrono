# Chrono — Task & Time Tracking

A full-stack task and time tracking app. Users can create and manage tasks, run a persistent timer, review and correct time logs, and see daily and weekly productivity summaries.

## Demo

**Live demo:** [https://chrono-cyan-three.vercel.app](https://chrono-cyan-three.vercel.app)

**Backend API:** [https://chrono-qrxe.onrender.com](https://chrono-qrxe.onrender.com)  
**Health check:** [https://chrono-qrxe.onrender.com/api/health](https://chrono-qrxe.onrender.com/api/health)

There is no seeded demo account. Create an account through the sign-up screen when running the app.

## Tech stack

- React, Vite, Tailwind CSS, Axios
- Node.js, Express
- MongoDB and Mongoose
- JWT authentication in HTTP-only cookies
- Optional Groq API integration for task text enhancement

## Features

- Sign up, sign in, and sign out; password hashes are stored with bcrypt.
- User-scoped task and time-log APIs.
- Create tasks from natural language, with optional AI title and description suggestions.
- Edit task details and status; delete tasks and their completed logs.
- Start and stop one persistent timer per user. The active timer survives refreshes.
- View, edit, and delete completed time logs. Updating or deleting a log adjusts the task's accumulated time.
- View today's tracked time, tasks worked on, current task status counts, and a seven-day chart.
- API validation, JSON errors, a health endpoint, and request-origin checks for browser mutations.

## Local development

### Requirements

- Node.js 20.19+ (Vite 8 requirement)
- MongoDB Atlas or a local MongoDB replica set. Timer stopping and data cleanup use transactions, which require a replica set.

### 1. Configure and run the backend

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Set `MONGO_URI` to your MongoDB replica-set connection string and replace `JWT_SECRET` with a unique random value. For example, generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then start the API:

```powershell
npm run dev
```

The backend runs at `http://localhost:5000`. Its health endpoint is `http://localhost:5000/api/health`.

`GROQ_API_KEY` is optional. Without it, task enhancement returns a readable fallback based on the submitted text.

### 2. Configure and run the frontend

In another terminal:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The Vite development server proxies `/api` requests to the local backend. `VITE_API_URL` can instead be set to the backend origin when needed.

### Useful commands

```powershell
# In client/
npm run lint
npm run build

# In server/
npm start
npm run dev
```

## API overview

All task, summary, and timer endpoints require the authenticated HTTP-only session cookie.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Create an account |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/logout` | Clear the session cookie |
| `GET` | `/api/auth/me` | Get the current user |
| `GET` / `POST` | `/api/tasks` | List / create tasks |
| `PATCH` / `DELETE` | `/api/tasks/:id` | Update / delete a task |
| `POST` | `/api/tasks/enhance` | Suggest a task title and description |
| `GET` | `/api/tasks/:id/timelogs` | List logs for a task |
| `GET` | `/api/timers` | List the user's time logs |
| `GET` | `/api/timers/active` | Get the active timer |
| `POST` | `/api/timers/start` / `/api/timers/stop` | Start / stop timing |
| `PATCH` / `DELETE` | `/api/timers/:id` | Edit / delete a completed time log |
| `GET` | `/api/summary/daily?tz=<IANA timezone>` | Get today's summary and seven-day totals |
| `GET` | `/api/health` | Check API availability |

## Deployment

The frontend is deployed on Vercel and the backend API is deployed on Render. The Vercel rewrite in `client/vercel.json` proxies `/api/*` requests to the Render service, keeping browser API requests on the frontend origin.

For redeployments, configure the Render service with `MONGO_URI`, a strong `JWT_SECRET`, `NODE_ENV=production`, and `CLIENT_URL=https://chrono-cyan-three.vercel.app`. Keep `GROQ_API_KEY` on the backend only if AI task enhancement is enabled.

The API uses HTTPS and secure HTTP-only session cookies in production. Never commit `.env` files or production secrets.
