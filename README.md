# TaskFlow - Todo List Application

A full-stack todo list application built with Node.js, Express, MongoDB, and Bootstrap.

## Features

- ✨ Add, edit, delete, and now tag tasks
- ✅ Mark tasks as complete/incomplete
- 📅 Set due dates and recurrence suggestions
- 🎯 Priority levels (low, medium, high)
- 🤖 AI Task Classifier powered by Groq (`/api/classify`)
  - Parses multiple tasks from a single prompt
  - Extracts deadlines, estimates, reminders, recurrence, tags, confidence
- 🔥 Daily login streak tracking with best-streak badges
- 🔍 Sort tasks by created date, due date, priority, or title
- 👤 User-scoped tasks (userId-based, ready for auth integration)
- 💾 Persistent storage with MongoDB + telemetry for parsed tasks
- 📱 Responsive Bootstrap dashboard with AI preview + quick add flow

## Project Structure

```
todo-app/
├── server.js              # Express app bootstrap + routers
├── package.json           # Dependencies and scripts (ES modules enabled)
├── .env                   # Environment variables (Mongo, Groq, etc.)
├── lib/                   # Classifier helpers
│   ├── heuristics.js
│   ├── llmClient.js
│   ├── prompt.js
│   ├── taskSchema.js
│   └── validator.js
├── models/
│   ├── Task.js            # Main task model (title, priority, tags, etc.)
│   └── TaskParse.js       # Telemetry for AI classification attempts
├── routes/
│   ├── tasks.js           # CRUD API with userId scoping
│   └── classify.js        # POST /api/classify (Groq-powered parser)
└── public/                # Static web assets (dashboard, todos, auth views)
    ├── dashboard.html / .css / .js
    ├── todos.html / .css / .js
    └── index.html
```

## Architecture

```
┌─────────────────────────────┐
│         Browser UI          │
│  - dashboard.html/.js       │
│  - todos.html               │
│  - auth views               │
│                             │
│  Fetch /api/tasks           │
│  Fetch /api/classify        │
└──────────────▲──────────────┘
               │
               │ HTTP (JSON)
               │
┌──────────────┴──────────────┐
│     Node/Express Server     │
│  server.js                  │
│  ├─ routes/tasks.js         │
│  │   • CRUD w/ userId       │
│  │   • Uses Task model      │
│  ├─ routes/classify.js      │
│      • Builds prompt        │
│      • Calls Groq LLM       │
│      • Validates w/ AJV     │
│      • Saves TaskParse      │
└───────┬─────────┬───────────┘
        │         │
        │         │
┌───────▼───┐  ┌──▼──────────────────────┐
│ MongoDB   │  │ Groq LLM API            │
│ Task      │  │ (llama-3.1-8b-instant)  │
│ collection│  │ via groq-sdk            │
│  • title  │  │                         │
│  • dueDate│  │  - JSON schema enforced │
│  • tags   │  │  - Returns tasks array  │
└───────┬───┘  └───────────▲─────────────┘
        │                  │
        │                  │
┌───────▼────────────┐     │
│ TaskParse          │     │
│ collection         │     │
│  • sourceText      │     │
│  • normalizedTasks │<────┘
│  • issues, latency │
└────────────────────┘
```

## Setup Instructions

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (local installation or MongoDB Atlas)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
   - The `.env` file is already created. Update if needed:
   ```
   MONGODB_URI=mongodb://localhost:27017/todoapp
   PORT=3000
   GROQ_API_KEY=sk-...
   CLASSIFIER_MODEL=llama-3.1-8b-instant
   CLASSIFIER_TEMPERATURE=0
   ```
   - For MongoDB Atlas, use your connection string:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/todoapp
   ```

3. Start MongoDB:
   - If using local MongoDB, make sure MongoDB is running
   - For MongoDB Atlas, ensure your connection string is correct

4. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

5. Open your browser and navigate to:
```
http://localhost:3000
```

## API Endpoints

All endpoints require a `userId` parameter (query string or `x-user-id` header).

- `GET /api/tasks?userId=<userId>&sortBy=<field>&order=<asc|desc>` - Get all tasks for a user
- `POST /api/tasks?userId=<userId>` - Create a new task
- `PATCH /api/tasks/:id?userId=<userId>` - Update a task (title, dueDate, priority, completed)
- `DELETE /api/tasks/:id?userId=<userId>` - Delete a task
- `POST /api/classify` - Run Groq-powered AI parsing  
  Request body:
  ```json
  {
    "text": "Buy groceries Saturday morning then schedule dentist for Tuesday 9am",
    "userId": "demo-user",
    "timezone": "Asia/Kolkata",
    "prompt": "optional custom instructions"
  }
  ```
  Response:
  ```json
  {
    "tasks": [
      {
        "title": "Buy weekly groceries",
        "deadline": "2025-11-15T06:30:00.000Z",
        "priority": "medium",
        "tags": ["shopping","errands"],
        "...": "other schema fields"
      },
      {
        "title": "Schedule dentist appointment",
        "deadline": "2025-11-18T03:30:00.000Z",
        "priority": "high",
        "tags": ["personal","health"]
      }
    ],
    "meta": {
      "latencyMs": 950,
      "model": "llama-3.1-8b-instant",
      "fallbackUsed": false
    }
  }
  ```
- `GET /health` - Health check endpoint

### Task Schema

```javascript
{
  userId: String (required, indexed),
  title: String (required),
  dueDate: Date (optional),
  priority: "low" | "medium" | "high" (default: "medium"),
  tags: [String] (optional),
  completed: Boolean (default: false),
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

### AI Classifier Schema (tasks array)

Each parsed task follows:

```json
{
  "title": "string",
  "description": "string|null",
  "priority": "low|medium|high",
  "category": "work|personal|study|shopping|other",
  "deadline": "ISO8601|null",
  "estimated_minutes": 123|null,
  "start_time_suggestion": "ISO8601|null",
  "recurrence": "none|daily|weekly|monthly|custom",
  "recurrence_rule": "string|null",
  "reminder_minutes_before": 5|null,
  "is_subtask_of": "string|null",
  "source_text": "original snippet",
  "confidence": 0.0-1.0,
  "parsed_at": "ISO8601",
  "model_version": "string",
  "tags": ["string"]
}
```

The frontend dashboard displays each parsed task with editable previews and a one-click “Add to My Tasks” button that persists the title/dueDate/priority/tags via `/api/tasks`.

## Technologies Used

- **Backend**: Node.js (ESM) + Express, routers in `routes/`
- **Database**: MongoDB via Mongoose (`Task`, `TaskParse`)
- **AI Layer**: Groq SDK (`llama-3.1-8b-instant`), AJV validation, chrono-node & luxon heuristics
- **Frontend**: Vanilla JS dashboards, Bootstrap 5 styles, Chart.js for analytics
- **Tooling**: dotenv for config, nodemon for dev, fetch-based API calls with `userId` scoping

## User Authentication

Currently uses a simple `userId` parameter for user scoping. The default demo user is `"demo-user"`. Replace with real authentication (JWT, sessions, etc.) in production.

## Conclusion

TaskFlow now combines a classic CRUD todo list with an AI-assisted intake flow. Users can describe one or many tasks in plain language, preview parsed results (titles, deadlines, reminders, recurrence, tags, confidence), and save validated items directly to MongoDB. The Groq-powered backend enforces a strict schema, applies heuristics for low-confidence fields, and records telemetry for ongoing improvements. This gives a fast, auditable path from messy input to structured tasks without sacrificing manual control.

## Future Work

- **Authentication & permissions:** replace the demo `userId` query parameter with real auth (JWT/session) and enforce per-user task ownership.
- **Calendar & reminders:** integrate Google/Microsoft calendars to surface availability windows, sync reminders, and auto-schedule start times.
- **Personalization & learning:** use `TaskParse` telemetry plus user corrections to fine-tune prompts, adapt field defaults, or train lightweight preference models.
- **Batch actions:** allow “Save all parsed tasks” plus bulk editing/tagging from the classifier preview.
- **Offline/PWA support:** cache dashboard assets and local task drafts so the app remains usable without connectivity.
- **Analytics dashboard:** build an internal admin UI to review parse accuracy, latency, confidence calibration, and tagged usage trends.
- **Alternative LLM providers:** add a provider abstraction layer (e.g., Ollama, Azure OpenAI) so the classifier can switch models without code changes.

## License

ISC
