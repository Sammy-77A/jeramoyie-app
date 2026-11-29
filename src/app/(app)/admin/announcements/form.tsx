"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/ui";
import { createAnnouncement, type AnnouncementState } from "./actions";

/**
 * Controlled fields: if the office makes a mistake, the words they typed are
 * still there when the error comes back. React's automatic form reset only
 * affects uncontrolled inputs, which is what used to wipe the draft.
 */
export function AnnouncementForm() {
  const [state, action, pending] = useActionState<AnnouncementState, FormData>(createAnnouncement, null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState("normal");
  const titleRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state?.ok) {
      setTitle("");
      setMessage("");
      setPriority("normal");
    }
    if (state?.field === "title") titleRef.current?.focus();
    if (state?.field === "message") messageRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label className={labelClass} htmlFor="title">
            Title
          </label>
          <input
            ref={titleRef}
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            className={inputClass}
            aria-invalid={state?.field === "title" || undefined}
          />
          <p className="mt-1 text-xs text-muted">{title.trim().length}/200</p>
        </div>
        <div>
          <label className={labelClass} htmlFor="priority">
            Priority
          </label>
          <select
            id="priority"
            name="priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            className={inputClass}
          >
            <option value="normal">Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="message">
          Message
        </label>
        <textarea
          ref={messageRef}
          id="message"
          name="message"
          rows={4}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={4000}
          className={inputClass}
          aria-invalid={state?.field === "message" || undefined}
        />
        <p className="mt-1 text-xs text-muted">{message.trim().length}/4000 characters</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? "Posting…" : "Post"}
        </button>
        {state?.ok ? (
          <p className="text-sm text-jade-700">Posted. It is on every member&apos;s dashboard now.</p>
        ) : null}
        {state?.error ? <p className="text-sm text-accent-600">{state.error}</p> : null}
      </div>
    </form>
  );
}
