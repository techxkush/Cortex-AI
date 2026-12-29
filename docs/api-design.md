# CORTEX — API Design

## 1. Overview

CORTEX uses REST APIs to connect the Next.js frontend with the FastAPI backend.

The backend handles authentication verification, AI processing, memory retrieval, agent execution, integrations and notifications.

**Base URL (Development):**
```text
http://localhost:8000/api/v1
```

**API Format:** REST  
**Data Format:** JSON  
**Backend Framework:** FastAPI  
**Authentication:** Supabase Auth (JWT)

---

## 2. API Modules

| Module | Responsibility |
|---|---|
| Auth | User authentication and profile |
| Chat | Conversations and AI responses |
| Memory | Store and retrieve memories |
| Tasks | Task management |
| Projects | Project management |
| Agents | Autonomous task execution |
| Integrations | External application connections |
| Reminders | Scheduled reminders |
| Notifications | Proactive user notifications |

---

## 3. Authentication APIs

### GET /auth/me
Returns the authenticated user's profile.

### PATCH /auth/me
Updates user profile information.

---

## 4. Chat APIs

### POST /chat
Sends a message to CORTEX AI.

Request:
```json
{
  "conversation_id": "uuid",
  "message": "Schedule a meeting tomorrow"
}
```

Response:
```json
{
  "conversation_id": "uuid",
  "response": "I can help you schedule that meeting.",
  "status": "completed"
}
```

### GET /chat/conversations
Returns the user's conversations.

### GET /chat/conversations/{conversation_id}
Returns messages from a conversation.

### DELETE /chat/conversations/{conversation_id}
Deletes a conversation.

---

## 5. Memory APIs

### POST /memory
Creates a new memory.

### GET /memory
Retrieves stored memories.

### GET /memory/search
Searches memories using semantic similarity.

### PATCH /memory/{memory_id}
Updates an existing memory.

### DELETE /memory/{memory_id}
Deletes a memory.

---

## 6. Task APIs

### POST /tasks
Creates a new task.

### GET /tasks
Returns all user tasks.

### GET /tasks/{task_id}
Returns task details.

### PATCH /tasks/{task_id}
Updates a task.

### DELETE /tasks/{task_id}
Deletes a task.

---

## 7. Project APIs

### POST /projects
Creates a project.

### GET /projects
Returns all projects.

### GET /projects/{project_id}
Returns project details.

### PATCH /projects/{project_id}
Updates project information.

### DELETE /projects/{project_id}
Deletes a project.

---

## 8. Agent APIs

### POST /agents/run
Starts an autonomous agent execution.

Request:
```json
{
  "task": "Review my pending assignments and create a study plan"
}
```

Response:
```json
{
  "agent_run_id": "uuid",
  "status": "running",
  "message": "Task execution started"
}
```

### GET /agents/runs
Returns agent execution history.

### GET /agents/runs/{run_id}
Returns execution details.

### GET /agents/runs/{run_id}/steps
Returns individual execution steps.

### POST /agents/approvals/{approval_id}
Approves or rejects a pending action.

Request:
```json
{
  "decision": "approved"
}
```

---

## 9. Integration APIs

### GET /integrations
Returns connected applications.

### POST /integrations/{provider}/connect
Starts an external application connection.

### POST /integrations/{provider}/disconnect
Disconnects an application.

### GET /integrations/{provider}/status
Returns integration status.

---

## 10. Reminder APIs

### POST /reminders
Creates a reminder.

### GET /reminders
Returns all reminders.

### PATCH /reminders/{reminder_id}
Updates a reminder.

### DELETE /reminders/{reminder_id}
Deletes a reminder.

---

## 11. Notification APIs

### GET /notifications
Returns user notifications.

### PATCH /notifications/{notification_id}/read
Marks a notification as read.

### DELETE /notifications/{notification_id}
Deletes a notification.

---

## 12. API Security

- All protected endpoints require a valid Supabase JWT.
- Backend verifies user identity before processing requests.
- Users can only access their own records.
- Row Level Security provides database-level protection.
- Sensitive actions require user approval.
- API keys and OAuth tokens remain on the backend.
- Request validation will use Pydantic.
- Rate limiting will protect important endpoints.

---

## 13. Error Handling

CORTEX will use standard HTTP status codes.

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Bad request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Resource not found |
| 422 | Validation error |
| 429 | Too many requests |
| 500 | Internal server error |

Error Response:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data"
  }
}
```

---

## 14. API Development Principles

- Keep APIs modular.
- Use consistent request and response formats.
- Validate incoming data.
- Handle errors centrally.
- Protect user data.
- Document endpoints using FastAPI Swagger.
- Version APIs using `/api/v1`.

---

**Frontend:** Next.js + TypeScript  
**Backend:** FastAPI + Python  
**Communication:** REST + JSON  
**Authentication:** Supabase JWT