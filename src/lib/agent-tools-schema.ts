export type AgentToolName =
  | "create_task"
  | "suggest_task"
  | "approve_suggested_task"
  | "update_task"
  | "complete_task"
  | "cancel_task"
  | "list_tasks"
  | "create_contact"
  | "update_contact"
  | "delete_contact"
  | "list_contacts"
  | "create_calendar_event"
  | "update_calendar_event"
  | "delete_calendar_event"
  | "list_calendar_events"
  | "search_mail"
  | "search_workspace"
  | "save_email_draft"
  | "get_executive_briefing"
  | "list_notifications"
  | "mark_all_notifications_read"
  | "workspace_operational_summary";

export const GROQ_AGENT_TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "create_task",
      description:
        "EXECUTE: Create an active task (status pending by default). Use when the operator clearly wants the task added now.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: { type: "string", description: "YYYY-MM-DD" },
          status: {
            type: "string",
            enum: ["pending", "in_progress", "waiting"],
          },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "suggest_task",
      description:
        "PREPARE: Propose a task for operator approval (status suggested). Use when inferring from conversation without explicit approval.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: { type: "string" },
          sourceNote: {
            type: "string",
            description: "Where this came from (email text, meeting, etc.)",
          },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "approve_suggested_task",
      description: "EXECUTE: Approve a suggested task (moves to pending).",
      parameters: {
        type: "object",
        properties: { taskTitle: { type: "string" } },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "update_task",
      description: "EXECUTE: Update a task by title match.",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: { type: "string" },
          status: {
            type: "string",
            enum: [
              "suggested",
              "pending",
              "in_progress",
              "waiting",
              "completed",
              "cancelled",
            ],
          },
        },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "complete_task",
      description: "EXECUTE: Mark task completed by title.",
      parameters: {
        type: "object",
        properties: { taskTitle: { type: "string" } },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "cancel_task",
      description: "EXECUTE: Cancel a task by title.",
      parameters: {
        type: "object",
        properties: { taskTitle: { type: "string" } },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_tasks",
      description: "READ: List tasks by filter.",
      parameters: {
        type: "object",
        properties: {
          filter: {
            type: "string",
            enum: [
              "open",
              "overdue",
              "due_today",
              "suggested",
              "high_priority",
              "completed",
              "all",
            ],
          },
        },
        required: ["filter"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "create_contact",
      description: "EXECUTE: Add a contact.",
      parameters: {
        type: "object",
        properties: {
          fullName: { type: "string" },
          email: { type: "string" },
          organization: { type: "string" },
          jobTitle: { type: "string" },
          phone: { type: "string" },
          notes: { type: "string" },
        },
        required: ["fullName"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "update_contact",
      description: "EXECUTE: Update contact by name match.",
      parameters: {
        type: "object",
        properties: {
          contactName: { type: "string" },
          fullName: { type: "string" },
          email: { type: "string" },
          organization: { type: "string" },
          jobTitle: { type: "string" },
          phone: { type: "string" },
          notes: { type: "string" },
        },
        required: ["contactName"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_contact",
      description: "EXECUTE: Remove a contact by name match.",
      parameters: {
        type: "object",
        properties: { contactName: { type: "string" } },
        required: ["contactName"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_contacts",
      description: "READ: List contacts, optional search substring.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "create_calendar_event",
      description: "EXECUTE: Create local calendar event.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          location: { type: "string" },
          startAt: { type: "string" },
          endAt: { type: "string" },
          allDay: { type: "boolean" },
        },
        required: ["title", "startAt", "endAt"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "update_calendar_event",
      description: "EXECUTE: Update event by title match.",
      parameters: {
        type: "object",
        properties: {
          eventTitle: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          location: { type: "string" },
          startAt: { type: "string" },
          endAt: { type: "string" },
        },
        required: ["eventTitle"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_calendar_event",
      description: "EXECUTE: Delete event by title match.",
      parameters: {
        type: "object",
        properties: { eventTitle: { type: "string" } },
        required: ["eventTitle"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_calendar_events",
      description: "READ: List events (upcoming, today, or all).",
      parameters: {
        type: "object",
        properties: {
          filter: { type: "string", enum: ["upcoming", "today", "all"] },
        },
        required: ["filter"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search_mail",
      description:
        "READ: Search synced mail and live Gmail by sender, subject, or keyword. Use this whenever the operator asks you to check, find, or explain an email. Returns the message body.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "Sender name, email, subject, or keywords. Example: Dinoman Era",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search_workspace",
      description: "READ: Search tasks and contacts.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_email_draft",
      description:
        "PREPARE: Save an email draft locally (does not send). Use when asked to draft or write an email.",
      parameters: {
        type: "object",
        properties: {
          to: { type: "string" },
          subject: { type: "string" },
          body: { type: "string" },
        },
        required: ["subject", "body"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_executive_briefing",
      description:
        "READ: Pull structured briefing data for the executive (tasks, meetings, alerts). Narrate this in your reply.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "workspace_operational_summary",
      description: "READ: KPI-style counts for reports (tasks, contacts, events, suggested).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_notifications",
      description: "READ: List unread notifications.",
      parameters: {
        type: "object",
        properties: { unreadOnly: { type: "boolean" } },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "mark_all_notifications_read",
      description: "EXECUTE: Mark all workspace notifications read.",
      parameters: { type: "object", properties: {} },
    },
  },
];

export type GroqToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};