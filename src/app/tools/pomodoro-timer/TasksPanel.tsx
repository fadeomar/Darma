"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { moveFocus, Sheet, type ConfirmRequest } from "./dialogs";
import { countByTask } from "./reports";
import { MAX_TASKS, MAX_TITLE } from "./storage";
import type { PomodoroState } from "./store";
import type { PomodoroTask } from "./types";
import { getPomodoroStore } from "./usePomodoro";

const estimates = Array.from({ length: 13 }, (_, count) => <option key={count} value={count}>{count === 0 ? "No estimate" : `${count} session${count === 1 ? "" : "s"}`}</option>);

function EditTask({ task, onClose }: { task: PomodoroTask; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [estimate, setEstimate] = useState(task.estimate);
  return (
    <Sheet title="Edit task" onClose={onClose} initialFocus="#pomo-edit-title">
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) return document.getElementById("pomo-edit-title")?.focus();
        getPomodoroStore().updateTask(task.id, { title, estimate });
        onClose();
      }}>
        <label className="block text-sm font-semibold">Task<Input id="pomo-edit-title" className="mt-1" required maxLength={MAX_TITLE} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="block text-sm font-semibold">Planned focus sessions<Select className="mt-1" value={estimate} onChange={(event) => setEstimate(Number(event.target.value))}>{estimates}{estimate > 12 ? <option value={estimate}>{estimate} sessions</option> : null}</Select></label>
        <p className="text-sm text-[var(--color-text-secondary)]">Sessions already in your history keep the old name.</p>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Save task</Button></div>
      </form>
    </Sheet>
  );
}

export function TasksPanel({ state, onConfirm, onMessage }: { state: PomodoroState; onConfirm: (request: ConfirmRequest) => void; onMessage: (message: string) => void }) {
  const store = getPomodoroStoreOnClient();
  const { tasks, settings, history } = state;
  const [title, setTitle] = useState("");
  const [estimate, setEstimate] = useState(0);
  const [editing, setEditing] = useState<PomodoroTask | null>(null);
  const counts = useMemo(() => countByTask(history), [history]);
  const open = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);

  const row = (task: PomodoroTask) => {
    const count = counts.get(task.id) ?? 0;
    const current = settings.activeTaskId === task.id && !task.done;
    return (
      <li key={task.id} className={`rounded-[var(--radius-md)] border px-2 ${current ? "border-[var(--color-primary)]" : "border-[var(--color-border-default)]"}`}>
        <div className="flex items-start gap-1">
          <label className="flex min-h-11 min-w-0 flex-1 items-start gap-2 py-3">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--color-primary)]" checked={task.done} onChange={(event) => { store?.updateTask(task.id, { done: event.target.checked }); onMessage(event.target.checked ? "Task marked as done." : "Task moved back to your list."); moveFocus("#pomo-tasks-title"); }} />
            <span className={`min-w-0 break-words text-sm font-semibold ${task.done ? "line-through" : ""}`}>{task.title}</span>
          </label>
          <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`Edit ${task.title}`} onClick={() => setEditing(task)}><Pencil className="h-4 w-4" aria-hidden /></Button>
          <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`Delete ${task.title}`} onClick={() => onConfirm({ title: "Delete this task?", body: <p>&ldquo;{task.title}&rdquo; will be removed. Its finished sessions stay in your history.</p>, confirm: "Delete task", danger: true, run: () => { store?.deleteTask(task.id); moveFocus("#pomo-tasks-title"); } })}><Trash2 className="h-4 w-4" aria-hidden /></Button>
        </div>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 pb-1 pl-7 text-sm text-[var(--color-text-secondary)]">
          <span>{task.estimate ? `${count} of ${task.estimate} sessions` : `${count} session${count === 1 ? "" : "s"}`}</span>
          {task.done ? null : <Button size="sm" variant={current ? "soft" : "ghost"} className="min-h-11" aria-pressed={current} onClick={() => store?.selectTask(current ? null : task.id)}>{current ? "Working on this" : "Work on this"}<span className="sr-only">: {task.title}</span></Button>}
        </div>
      </li>
    );
  };

  return (
    <section aria-labelledby="pomo-tasks-title" className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4 sm:p-5">
      <h2 id="pomo-tasks-title" tabIndex={-1} className="text-lg font-bold focus:outline-none">Tasks <span className="font-normal text-[var(--color-text-secondary)]">(optional)</span></h2>
      <form className="mt-2 space-y-2" onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) return document.getElementById("pomo-new-task")?.focus();
        if (store?.addTask(title, estimate)) {
          setTitle("");
          setEstimate(0);
          onMessage("Task added.");
        } else onMessage(`You can keep up to ${MAX_TASKS} tasks. Delete one to add another.`);
      }}>
        <label htmlFor="pomo-new-task" className="block text-sm font-semibold">What do you want to work on?</label>
        <Input id="pomo-new-task" className="scroll-mt-32" maxLength={MAX_TITLE} value={title} onChange={(event) => setTitle(event.target.value)} autoComplete="off" />
        <div className="flex gap-2">
          <Select aria-label="Planned focus sessions" className="flex-1" value={estimate} onChange={(event) => setEstimate(Number(event.target.value))}>{estimates}</Select>
          <Button type="submit" variant="secondary" className="shrink-0">Add task</Button>
        </div>
      </form>
      {open.length ? <ul className="mt-3 space-y-2" aria-label="Open tasks">{open.map(row)}</ul> : null}
      {done.length ? (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Done ({done.length})</summary>
          <ul className="space-y-2" aria-label="Done tasks">{done.map(row)}</ul>
        </details>
      ) : null}
      <p className="mt-3 text-sm text-[var(--color-text-secondary)]">Need due dates or boards? Use <Link href="/tools/todo-list" className="font-semibold underline">Darma Tasks</Link>.</p>
      {editing ? <EditTask task={editing} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}

const getPomodoroStoreOnClient = () => (typeof window === "undefined" ? null : getPomodoroStore());
