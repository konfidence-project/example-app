"use client";
import { useActionState } from "react";

import { type FormState, schedule } from "./actions";
import styles from "./schedule-form.module.css";

const empty: FormState = { error: null, values: {} };

// The flags decide which fields exist. The page reads them per request from
// the vector, so a promotion that changes a flag changes the form without a
// rebuild.
export function ScheduleForm({
  videoSlots,
  candidateNotes,
}: {
  videoSlots: boolean;
  candidateNotes: boolean;
}) {
  const [state, action, pending] = useActionState(schedule, empty);
  const { values } = state;

  return (
    <form action={action} className={styles.form}>
      <label className={styles.field}>
        Name
        <input
          className={styles.control}
          name="name"
          required
          autoComplete="off"
          defaultValue={values.name}
        />
      </label>
      <label className={styles.field}>
        Email
        <input
          className={styles.control}
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder="name@example.com"
          defaultValue={values.email}
        />
      </label>
      <label className={styles.field}>
        Time
        <input
          className={styles.control}
          name="slotTime"
          type="datetime-local"
          required
          defaultValue={values.slotTime}
        />
      </label>
      <label className={styles.field}>
        Type
        <select
          className={styles.control}
          name="slotType"
          defaultValue={values.slotType ?? "onsite"}
        >
          <option value="onsite">Onsite</option>
          <option value="phone">Phone</option>
          {videoSlots && <option value="video">Video</option>}
        </select>
      </label>
      {candidateNotes && (
        <label className={`${styles.field} ${styles.wide}`}>
          Notes
          <input
            className={styles.control}
            name="notes"
            autoComplete="off"
            defaultValue={values.notes}
          />
        </label>
      )}
      {state.error && <p className={`${styles.error} ${styles.wide}`}>{state.error}</p>}
      <div className={`${styles.actions} ${styles.wide}`}>
        <button className={styles.button} type="submit" disabled={pending}>
          {pending ? "Scheduling…" : "Schedule interview"}
        </button>
      </div>
    </form>
  );
}
