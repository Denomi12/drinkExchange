export type Period = "today" | "week" | "custom";

export interface DateRange {
  from: string;
  to: string;
}

/** Polnoč lokalnega dne, zamaknjena za `days` dni (setDate upošteva prehod na poletni čas). */
function midnight(date: Date, days = 0) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/** Datum iz polja `<input type="date">` (YYYY-MM-DD) kot lokalna polnoč ali null. */
function parseDay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

/**
 * Izbrano obdobje kot polodprt interval [from, to) v ISO (UTC) za API.
 * Zadnji dan obdobja je vključen. Vrne null, če poljubno obdobje ni veljavno.
 */
export function periodRange(period: Period, today: Date, custom?: DateRange): DateRange | null {
  let from: Date;
  let to: Date;
  if (period === "custom") {
    const start = parseDay(custom?.from ?? "");
    const end = parseDay(custom?.to ?? "");
    if (!start || !end || end < start) return null;
    from = start;
    to = midnight(end, 1);
  } else {
    from = midnight(today, period === "week" ? -6 : 0);
    to = midnight(today, 1);
  }
  return { from: from.toISOString(), to: to.toISOString() };
}

/** Lokalni datum v obliki YYYY-MM-DD za `<input type="date">`. */
export function toDateInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
