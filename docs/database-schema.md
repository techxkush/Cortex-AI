# CORTEX — Database Schema

## 1. Overview

CORTEX uses Supabase PostgreSQL as its primary database.

The database stores user information, conversations, messages, memories, preferences, tasks, projects, integrations and AI agent execution history.

PostgreSQL with pgvector will support semantic memory retrieval.

## 2. Database Tables

### 2.1 Profiles

Stores user profile information.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key, references auth.users |
| full_name | TEXT | User's name |
| email | TEXT | User email |
| avatar_url | TEXT | Profile picture |
| timezone | TEXT | User timezone |
| created_at | TIMESTAMP | Account creation time |
| updated_at | TIMESTAMP | Last profile update |

### 2.2 Conversations

Stores chat conversations.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Owner of conversation |
| title | TEXT | Conversation title |
| created_at | TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | Last update |

### 2.3 Messages

Stores individual messages.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| conversation_id | UUID | Related conversation |
| role | TEXT | User, assistant or tool |
| content | TEXT | Message content |
| metadata | JSONB | Additional information |
| created_at | TIMESTAMP | Message timestamp |

### 2.4 Memories

Stores long-term user memories.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Memory owner |
| content | TEXT | Memory information |
| memory_type | TEXT | Episodic, semantic or procedural |
| importance | FLOAT | Memory importance score |
| embedding | VECTOR | Semantic embedding |
| metadata | JSONB | Additional context |
| created_at | TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | Last update |

### 2.5 User Preferences

Stores personalization settings.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | User reference |
| preference_key | TEXT | Preference name |
| preference_value | JSONB | Preference value |
| updated_at | TIMESTAMP | Last update |

### 2.6 Tasks

Stores personal tasks and assignments.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Task owner |
| project_id | UUID | Related project, optional |
| title | TEXT | Task title |
| description | TEXT | Task details |
| status | TEXT | Pending, in_progress, completed |
| priority | TEXT | Low, medium, high |
| due_date | TIMESTAMP | Deadline |
| created_at | TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | Last update |

### 2.7 Projects

Stores user projects.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Project owner |
| name | TEXT | Project name |
| description | TEXT | Project details |
| status | TEXT | Active, paused, completed |
| created_at | TIMESTAMP | Creation time |
| updated_at | TIMESTAMP | Last update |

### 2.8 Reminders

Stores scheduled reminders.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | User reference |
| title | TEXT | Reminder title |
| description | TEXT | Reminder details |
| remind_at | TIMESTAMP | Reminder time |
| status | TEXT | Pending, sent, cancelled |
| created_at | TIMESTAMP | Creation time |

### 2.9 Integrations

Stores connected application information.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | User reference |
| provider | TEXT | Google, GitHub, etc. |
| status | TEXT | Connected, disconnected |
| metadata | JSONB | Integration details |
| created_at | TIMESTAMP | Connection time |

OAuth tokens and secrets must be stored securely, never as plaintext in this table.

### 2.10 Agent Runs

Tracks autonomous agent executions.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | User reference |
| task_description | TEXT | Requested task |
| status | TEXT | Running, completed, failed |
| result | JSONB | Execution result |
| started_at | TIMESTAMP | Start time |
| completed_at | TIMESTAMP | Completion time |

### 2.11 Agent Steps

Tracks individual steps inside an agent run.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| agent_run_id | UUID | Related agent run |
| step_number | INTEGER | Execution order |
| action | TEXT | Action performed |
| output | JSONB | Step output |
| status | TEXT | Step status |
| created_at | TIMESTAMP | Creation time |

### 2.12 Agent Approvals

Stores actions waiting for user approval.

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | User reference |
| agent_run_id | UUID | Related agent run |
| action_description | TEXT | Action requiring approval |
| status | TEXT | Pending, approved, rejected |
| created_at | TIMESTAMP | Request time |
| resolved_at | TIMESTAMP | Approval decision time |

## 3. Database Relationships

- One user can have multiple conversations.
- One conversation can contain multiple messages.
- One user can have multiple memories.
- One user can have multiple preferences.
- One user can create multiple tasks.
- One project can contain multiple tasks.
- One user can own multiple projects.
- One user can have multiple reminders.
- One user can connect multiple integrations.
- One agent run can contain multiple agent steps.
- One agent run can require multiple approvals.

## 4. Memory Architecture

CORTEX will support three primary long-term memory types:

- Episodic Memory: Stores events and past interactions.
- Semantic Memory: Stores facts and knowledge about the user.
- Procedural Memory: Stores workflows, habits and instructions.

Working memory will temporarily hold context during active conversations and agent execution.

Vector embeddings will enable semantic similarity search using pgvector.

## 5. Security & Data Isolation

- Supabase Auth will handle user authentication.
- Every user-owned record must be associated with a user ID.
- Row Level Security (RLS) will restrict access to the owner's data.
- API keys and OAuth tokens must never be exposed to the frontend.
- Sensitive actions must require appropriate user approval.
- Agent execution history will support auditing.

## 6. Database Design Principles

- Use UUID primary keys.
- Use foreign keys to maintain relationships.
- Add indexes to frequently queried columns.
- Use JSONB for flexible metadata.
- Use timestamps to track record creation and updates.
- Apply Row Level Security to user-owned tables.
- Keep the schema modular and scalable.

## 7. Future Expansion

The database can later support:

- Personal Knowledge Graph
- Digital Twin
- Automation Rules
- Calendar Events
- Email Indexing
- Voice Interaction History
- Notification History
- Agent Skills and Custom Workflows
- Multimodal Memory

---

**Database:** Supabase PostgreSQL  
**Vector Search:** pgvector  
**Authentication:** Supabase Auth  
**Architecture:** Relational + Vector Database