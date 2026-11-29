# Pöü Agent — capabilities vs master plan

Reference: `Master plan.md` §12 (Pöü Agent), §10 (Tasks), §8–9 (Mail/Calendar).

Last updated: local UI + Groq tools (no live Gmail/Calendar send yet).

## Implemented now (agent tools + UI)

### Tasks & follow-ups
| Capability | Tool | Tier |
|------------|------|------|
| Create active task | `create_task` | EXECUTE |
| Propose task for approval | `suggest_task` | PREPARE |
| Approve suggested → pending | `approve_suggested_task` | EXECUTE |
| Update task | `update_task` | EXECUTE |
| Complete task | `complete_task` | EXECUTE |
| Cancel task | `cancel_task` | EXECUTE |
| List tasks (open, overdue, today, suggested, high priority, completed) | `list_tasks` | READ |
| Search tasks/contacts | `search_workspace` | READ |

### Contacts
| Capability | Tool | Tier |
|------------|------|------|
| Create contact | `create_contact` | EXECUTE |
| Update contact | `update_contact` | EXECUTE |
| Delete contact | `delete_contact` | EXECUTE |
| List/search contacts | `list_contacts` | READ |

### Calendar (local workspace)
| Capability | Tool | Tier |
|------------|------|------|
| Create event | `create_calendar_event` | EXECUTE |
| Update event | `update_calendar_event` | EXECUTE |
| Delete event | `delete_calendar_event` | EXECUTE |
| List events (upcoming / today / all) | `list_calendar_events` | READ |

### Mail (prepare only)
| Capability | Tool | Tier |
|------------|------|------|
| Save draft (Mail → Drafts) | `save_email_draft` | PREPARE |

### Briefing & operations
| Capability | Tool | Tier |
|------------|------|------|
| Executive briefing data | `get_executive_briefing` | READ |
| Workspace KPI summary | `workspace_operational_summary` | READ |
| List notifications | `list_notifications` | READ |
| Mark all notifications read | `mark_all_notifications_read` | EXECUTE |

### Agent UX (plan §12.1)
| Feature | Status |
|---------|--------|
| Chat + history threads | Done |
| Workspace-scoped context | Done |
| Suggested prompts | Done |
| Thinking / activity labels | Done |
| Tool loop (Groq function calling) | Done |
| Local tool audit log (`pou-agent-audit-v1`) | Done |
| Plain-text replies + light emoji | Done (prompt + sanitizer) |

---

## Master plan — not built yet (integration pass / later phases)

### Email intelligence (§12.2)
- Search live Gmail / threads
- Summarize conversations from provider
- Unanswered / pending commitment detection from mail
- Send / reply / forward / label (EXECUTE with confirmation)
- Attachment analysis from mail provider

### Calendar intelligence (§12.2)
- Google Calendar read/write sync
- Conflict detection across real calendars
- Available-slot finder on real calendars

### Task intelligence (advanced)
- Auto-discover tasks from email text (needs mail sync)
- Full task fields (assignee, executor, source ref, subtasks, dependencies)
- Task approval UI panel separate from chat
- Kanban-driven agent shortcuts from mail/calendar context

### Contact intelligence (advanced)
- Communication history per contact (needs mail)
- Relationship / briefing from real threads

### Reports (§13)
- Dedicated report generation agent tools (response times, weekly rollups from mail metrics)

### Platform (§12.3–12.4)
- Configurable EXECUTE permissions per action type
- Explicit confirmation modals for send/delete/external commitments
- Server-side permission enforcement (Supabase)
- `agent_messages` / `agent_actions` in DB
- Contextual agent entry from Dashboard, Mail, Task detail, etc.

### Multimodal
- Vision on attachments (partial — Groq vision model when images attached)
- Voice/audio analysis (stored only until STT integration)

---

## Try these in chat
- “Give me an executive briefing for today.”
- “Create a high priority task: Board pack review, due Friday.”
- “Suggest a task from this: John wants the proposal by Monday” → then “Approve that task.”
- “Draft an email to ops@example.com about tomorrow’s sync.” → check Mail → Drafts
- “What’s overdue?” / “List upcoming meetings.”