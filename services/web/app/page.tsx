import { type Interview, listInterviews, loadFlags } from "./data";
import styles from "./page.module.css";
import { ScheduleForm } from "./schedule-form";

// Rendered per request on the server: the flags and the interviews come from
// the vector that serves the request, never from the build.
export const dynamic = "force-dynamic";

// All times are UTC, the same zone the form asks for.
const dayKey = (iso: string) => iso.slice(0, 10);
const weekday = (date: Date) =>
  date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
const monthDay = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

function dayLabel(key: string): string {
  const date = new Date(`${key}T00:00:00Z`);
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  if (key === today) return "Today";
  if (key === tomorrow) return "Tomorrow";
  return weekday(date);
}

function groupByDay(interviews: Interview[]): [string, Interview[]][] {
  const days = new Map<string, Interview[]>();
  for (const interview of interviews.toSorted((a, b) => a.slot_time.localeCompare(b.slot_time))) {
    const key = dayKey(new Date(interview.slot_time).toISOString());
    days.set(key, [...(days.get(key) ?? []), interview]);
  }
  return [...days];
}

export default async function Page() {
  const flags = await loadFlags();
  let interviews: Interview[] = [];
  let error = "";
  try {
    interviews = await listInterviews();
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  const count = `${interviews.length} ${interviews.length === 1 ? "interview" : "interviews"}`;

  return (
    <>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Schedule</h1>
          <p className={styles.subtitle}>
            {error ? "Interviews unavailable" : `${count} scheduled`}
          </p>
        </div>
        <span className={styles.logo}>Konfidence</span>
      </header>

      <main className={styles.body}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              Schedule an interview <span className={styles.cardSubtitle}>Times in UTC</span>
            </h2>
          </div>
          <ScheduleForm videoSlots={flags.videoSlots} candidateNotes={flags.candidateNotes} />
        </section>

        {error && <p className={styles.error}>Could not load interviews: {error}</p>}
        {!error && interviews.length === 0 && (
          <section className={styles.card}>
            <p className={styles.state}>Nothing scheduled yet.</p>
          </section>
        )}

        {groupByDay(interviews).map(([key, day]) => {
          const date = new Date(`${key}T00:00:00Z`);
          return (
            <section key={key} className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>
                  {dayLabel(key)}
                  <span className={styles.cardSubtitle}>
                    {dayLabel(key) === weekday(date)
                      ? monthDay(date)
                      : `${weekday(date)}, ${monthDay(date)}`}
                  </span>
                </h2>
                <span className={styles.badge}>
                  {day.length} {day.length === 1 ? "interview" : "interviews"}
                </span>
              </div>
              <ul className={styles.rows}>
                {day.map((interview) => (
                  <li key={interview.id} className={styles.row}>
                    <span className={styles.time}>{clock(interview.slot_time)}</span>
                    <span className={styles.avatar} aria-hidden="true">
                      {initials(interview.candidate?.name ?? "?")}
                    </span>
                    <span className={styles.who}>
                      <span className={styles.name}>
                        {interview.candidate?.name ?? "Unknown candidate"}
                      </span>
                      {interview.candidate?.email && (
                        <span className={styles.email}>{interview.candidate.email}</span>
                      )}
                      {flags.candidateNotes && interview.candidate?.notes && (
                        <span className={styles.notes}>{interview.candidate.notes}</span>
                      )}
                    </span>
                    <span
                      className={`${styles.badge} ${interview.slot_type === "video" ? styles.video : ""}`}
                    >
                      {interview.slot_type}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>
    </>
  );
}
