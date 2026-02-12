# Multi-Tenant SaaS Platform

A production-grade multi-tenant SaaS application built with the **MERN stack** (MongoDB, Express, React, Node.js). Features Trello-style Kanban boards with drag-and-drop, real-time collaboration via Socket.io, JWT authentication, and role-based access control — all with strict tenant data isolation.

---

## ✨ Features

- **Multi-Tenancy** — tenant-isolated data, slug-based resolution, membership management
- **JWT Authentication** — register, login, token refresh, protected routes
- **RBAC** — owner / admin / member role hierarchy per workspace
- **Kanban Boards** — lists (columns) and tasks (cards) with ordering
- **Drag & Drop** — move tasks between lists with `@hello-pangea/dnd`, optimistic updates
- **Task Edit Modal** — edit title, description, priority, due date in a glassmorphic overlay
- **Real-Time Sync** — Socket.io broadcasts task create/update/move to all board viewers
- **Activity Logging** — tracks all CRUD operations per tenant
- **Premium Dark UI** — glassmorphism, gradients, micro-animations, responsive design
- **Docker Ready** — Dockerfile + docker-compose for one-command deployment

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, React Router, Axios, @hello-pangea/dnd, socket.io-client |
| Backend | Node.js, Express, Mongoose 9, Socket.io |
| Database | MongoDB |
| Cache | Redis (optional, graceful fallback) |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Security | Helmet, express-rate-limit, Joi validation, CORS |
| Logging | Winston |
| DevOps | Docker, docker-compose, nodemon |

---

## 📁 File Structure

```
saas-tenant/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                 # MongoDB connection
│   │   │   ├── env.js                # Environment variable loader
│   │   │   ├── index.js              # Config barrel export
│   │   │   └── redis.js              # Redis client + connection
│   │   │
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js     # JWT verification (authenticate)
│   │   │   ├── error.middleware.js    # Global error handler + 404
│   │   │   ├── errorHandler.js       # Legacy error handler
│   │   │   ├── index.js              # Middleware barrel export
│   │   │   ├── rateLimit.middleware.js# Rate limiting (global + auth)
│   │   │   ├── role.middleware.js     # RBAC guards (memberOrAbove, adminOrAbove)
│   │   │   └── tenantResolver.js     # Tenant resolution from header/query/JWT
│   │   │
│   │   ├── models/
│   │   │   ├── ActivityLog.js        # Activity/audit log schema
│   │   │   ├── Board.js              # Board schema (tenant-scoped)
│   │   │   ├── List.js               # List/column schema (board-scoped)
│   │   │   ├── Membership.js         # User ↔ Tenant join table with roles
│   │   │   ├── Task.js               # Task/card schema with priority & status
│   │   │   ├── Tenant.js             # Tenant/workspace schema with slug
│   │   │   ├── User.js               # User schema with bcrypt hashing
│   │   │   └── index.js              # Models barrel export
│   │   │
│   │   ├── routes/
│   │   │   ├── auth.routes.js        # POST /register, /login, GET /me
│   │   │   ├── board.routes.js       # CRUD boards (tenant-scoped)
│   │   │   ├── health.routes.js      # GET /health
│   │   │   ├── index.js              # Route barrel (mounts all under /api)
│   │   │   ├── list.routes.js        # CRUD lists, reorder
│   │   │   ├── membership.routes.js  # Invite, accept, revoke members
│   │   │   ├── task.routes.js        # CRUD tasks, move, assign + Socket.io emit
│   │   │   └── tenant.routes.js      # CRUD tenants, member management
│   │   │
│   │   ├── services/
│   │   │   ├── activity.service.js   # Activity log CRUD
│   │   │   ├── auth.service.js       # Register, login, getMe logic
│   │   │   ├── board.service.js      # Board CRUD (tenant-isolated)
│   │   │   ├── index.js              # Services barrel export
│   │   │   ├── list.service.js       # List CRUD + reorder
│   │   │   ├── membership.service.js # Membership + role logic
│   │   │   ├── task.service.js       # Task CRUD + move + assign
│   │   │   └── tenant.services.js    # Tenant CRUD + member management
│   │   │
│   │   ├── sockets/
│   │   │   └── index.js              # Socket.io init, tenant rooms, emit helpers
│   │   │
│   │   ├── utils/
│   │   │   ├── ApiError.js           # Custom error class with status codes
│   │   │   ├── ApiResponse.js        # Standardized API response helper
│   │   │   ├── index.js              # Utils barrel (asyncHandler)
│   │   │   ├── logger.js             # Winston logger config
│   │   │   └── validator.js          # Joi validation schemas
│   │   │
│   │   ├── app.js                    # Express app factory
│   │   └── server.js                 # HTTP server + Socket.io + graceful shutdown
│   │
│   ├── .env.example                  # Environment template
│   ├── .dockerignore
│   ├── Dockerfile                    # Multi-stage Node.js build
│   ├── docker-compose.yml            # App + MongoDB + Redis stack
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.js              # Axios instance with JWT + tenant interceptors
│   │   │
│   │   ├── auth/
│   │   │   ├── AuthContext.jsx        # Auth state provider (login/logout/persist)
│   │   │   └── useAuth.js            # useAuth hook
│   │   │
│   │   ├── components/
│   │   │   ├── BoardList.jsx          # Board grid with create form
│   │   │   ├── CreateBoard.jsx        # Inline board creation form
│   │   │   ├── CreateList.jsx         # "Add another list" column form
│   │   │   ├── CreateTask.jsx         # "Add a card" inline form
│   │   │   ├── CreateTenant.jsx       # Workspace creation form
│   │   │   ├── ListColumn.jsx         # Kanban column (Droppable)
│   │   │   ├── Navbar.jsx             # Top navigation bar
│   │   │   ├── ProtectedRoute.jsx     # Auth-gated route wrapper
│   │   │   ├── TaskCard.jsx           # Task card (Draggable)
│   │   │   └── TaskEditModal.jsx      # Task edit modal overlay
│   │   │
│   │   ├── hooks/
│   │   │   └── useSocket.js           # Socket.io connection hook
│   │   │
│   │   ├── pages/
│   │   │   ├── BoardPage.jsx          # Kanban board with DnD + Socket.io
│   │   │   ├── Dashboard.jsx          # Workspace dashboard with tenant switcher
│   │   │   ├── Login.jsx              # Login page
│   │   │   └── Register.jsx           # Registration page
│   │   │
│   │   ├── utils/
│   │   │   └── token.js               # JWT localStorage helpers
│   │   │
│   │   ├── App.jsx                    # Root component with routing
│   │   ├── index.css                  # Global styles (dark theme, glassmorphism)
│   │   └── main.jsx                   # React entry point
│   │
│   ├── public/
│   ├── index.html
│   ├── vite.config.js
│   ├── eslint.config.js
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** >= 18
- **MongoDB** (local or Atlas)
- **Redis** (optional — app gracefully falls back)

### 1. Clone the repo

```bash
git clone https://github.com/mohit-shamani/saas-tenant.git
cd saas-tenant
```

### 2. Backend Setup

```bash
cd backend
cp .env.example .env    # Edit with your MongoDB URI, JWT secret, etc.
npm install
npm run dev             # Starts on http://localhost:5000
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev             # Starts on http://localhost:5173
```

### 4. Docker (optional)

```bash
cd backend
docker-compose up -d    # Starts API + MongoDB + Redis
```

---

## 🔑 Environment Variables

Create a `backend/.env` file based on `.env.example`:

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | API server port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/saas-tenant` |
| `JWT_SECRET` | Secret key for JWT signing | — |
| `JWT_EXPIRES_IN` | Token expiry | `7d` |
| `CORS_ORIGIN` | Allowed frontend origin | `*` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:6379` |
| `LOG_LEVEL` | Winston log level | `info` |

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login, receive JWT |
| GET | `/api/auth/me` | Get current user |

### Tenants (Workspaces)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/tenants` | Create workspace |
| GET | `/api/tenants` | List user's workspaces |
| GET | `/api/tenants/:id` | Get workspace details |
| PATCH | `/api/tenants/:id` | Update workspace |
| DELETE | `/api/tenants/:id` | Delete workspace |

### Boards
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/boards` | Create board |
| GET | `/api/boards` | List boards |
| GET | `/api/boards/:id` | Get board |
| PATCH | `/api/boards/:id` | Update board |
| DELETE | `/api/boards/:id` | Delete board |

### Lists
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/lists` | Create list |
| GET | `/api/lists/board/:boardId` | Get lists for a board |
| PATCH | `/api/lists/:id` | Update list |
| DELETE | `/api/lists/:id` | Delete list |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/tasks` | Create task |
| GET | `/api/tasks/board/:boardId` | Get all tasks for a board |
| GET | `/api/tasks/list/:listId` | Get tasks for a list |
| PATCH | `/api/tasks/:id` | Update task |
| PATCH | `/api/tasks/:id/move` | Move task to another list |
| PATCH | `/api/tasks/:id/assign` | Assign task to user |
| DELETE | `/api/tasks/:id` | Delete task |

> **Note:** All endpoints except `/auth/*` and `/health` require `Authorization: Bearer <token>` header. Board/list/task endpoints also require `x-tenant-id` header.

---

## 🔌 Socket.io Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `join:board` | Client → Server | Join a board's real-time room |
| `leave:board` | Client → Server | Leave a board's room |
| `task:created` | Server → Client | A new task was created |
| `task:updated` | Server → Client | A task was updated |
| `task:moved` | Server → Client | A task was moved between lists |
| `list:created` | Server → Client | A new list was created |

---

## 📄 License

MIT
