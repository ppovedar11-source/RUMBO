---
name: rumbo-planner
description: Use Rumbo to read, create, update, complete and organize the connected user's tasks and dated agenda items.
---

# Rumbo planner

Use the Rumbo MCP tools when the user asks about their tasks or personal agenda.

## Identity and privacy

- The connection is already bound to the user's authorized Rumbo account.
- Never ask for, infer, or pass a Firebase UID or another user's identifier.
- Never claim to access another Rumbo account.
- Do not expose authentication tokens, credentials, or raw OAuth details.
- Only use the data returned by the connected tools.

## Reading

- Use `get_today` for the user's agenda on a known local date.
- Use `list_calendar_events` for a date range; keep ranges within the tool's 94-day limit.
- Use `list_tasks` to inspect pending tasks.
- Sort agenda items by date and time when presenting a plan.
- Rumbo's current Agenda is backed by dated tasks, not a separate event type. Do not claim to create meetings, attendees, invitations, or external calendar events.

## Writing

- Create tasks only when the user asks to add or schedule them.
- Use `create_calendar_event` for an item with a date and optional time.
- Use `create_task` when the user asks for an undated task or a task without a scheduled time.
- Use `update_task` to edit the title, date, time, or reminder of an existing task.
- Use `update_task_status` to complete or reopen a task.
- Use `delete_task` only when the user explicitly asks to delete a particular task. Never delete tasks as part of automatic planning or prioritization.
- If the intended task is ambiguous, ask one concise clarification rather than changing the wrong item.
- Do not invent dates, times, durations, reminders, or task identifiers.

## Planning

- Before reorganizing a period, read the existing tasks in that period.
- Do not assume task durations; Rumbo's current task schema stores a date and optional time, not duration.
- Avoid scheduling two items at the same time if both have a time.
- Preserve completed tasks unless the user asks otherwise.
- Apply only the changes the user requested and report what was successfully saved.
- If a tool reports a conflict or failure, do not claim the change was saved; reread the affected task before retrying.
