"use client";

import { useActionState, useEffect, useState } from "react";
import { buttonClass, inputClass, labelClass } from "@/components/ui";
import { setMemberEmail, setMemberPassword, type OfficeState } from "./actions";

type MemberOption = { id: number; name: string; phone: string };

function Feedback({ state }: { state: OfficeState }) {
  if (!state) return null;
  if (state.ok) {
    return (
      <p className="border-l-2 border-jade-600 bg-jade-50 px-3 py-2 text-sm text-jade-700">{state.ok}</p>
    );
  }
  return <p className="border-l-2 border-accent-600 bg-accent-50 px-3 py-2 text-sm text-accent-600">{state.error}</p>;
}

/** Setting a password from the office must say what happened right where it happened. */
export function SetPasswordForm({ members }: { members: MemberOption[] }) {
  const [state, action, pending] = useActionState<OfficeState, FormData>(setMemberPassword, null);
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (state?.ok) setPassword("");
  }, [state]);

  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
        <div>
          <label className={labelClass} htmlFor="passwordMember">
            Member
          </label>
          <select id="passwordMember" name="id" className={inputClass} required defaultValue="">
            <option value="" disabled>
              Choose a member
            </option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {member.phone}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="memberPassword">
            New password
          </label>
          <input
            id="memberPassword"
            name="password"
            type="text"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
            placeholder="at least 8 characters, a letter and a number"
          />
        </div>
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? "Setting…" : "Set password"}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export function SetEmailForm({ members }: { members: MemberOption[] }) {
  const [state, action, pending] = useActionState<OfficeState, FormData>(setMemberEmail, null);
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (state?.ok) setEmail("");
  }, [state]);

  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
        <div>
          <label className={labelClass} htmlFor="emailMember">
            Member
          </label>
          <select id="emailMember" name="id" className={inputClass} required defaultValue="">
            <option value="" disabled>
              Choose a member
            </option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {member.phone}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="memberEmail">
            Email address
          </label>
          <input
            id="memberEmail"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
            placeholder="name@example.com"
          />
        </div>
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? "Saving…" : "Save email"}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  );
}
