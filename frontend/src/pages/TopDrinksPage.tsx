import { useEffect, useMemo, useState } from "react";
import { FieldErrors } from "../components/FieldErrors";
import { api, formatEur } from "../lib/api";
import { type DateRange, type Period, periodRange, toDateInput } from "../lib/periods";
import type { TopDrinksReport } from "../lib/types";

const PERIODS: { value: Period; label: string }[] = [
  { value: "today", label: "Danes" },
  { value: "week", label: "Zadnjih 7 dni" },
  { value: "custom", label: "Poljubno" },
];

const formatPercent = (value: number) =>
  new Intl.NumberFormat("sl-SI", { maximumFractionDigits: 2 }).format(value) + " %";

export function TopDrinksPage() {
  const [today] = useState(() => new Date());
  const [period, setPeriod] = useState<Period>("today");
  const [custom, setCustom] = useState<DateRange>(() => ({ from: toDateInput(today), to: toDateInput(today) }));
  const [report, setReport] = useState<TopDrinksReport | null>(null);
  const [error, setError] = useState<unknown>(null);

  const range = useMemo(() => periodRange(period, today, custom), [period, today, custom]);

  useEffect(() => {
    if (!range) return;
    let ignore = false;
    const query = new URLSearchParams({ from: range.from, to: range.to });
    api<TopDrinksReport>(`/reports/top-drinks?${query}`).then(
      (data) => {
        if (ignore) return;
        setReport(data);
        setError(null);
      },
      (err: unknown) => {
        if (!ignore) setError(err);
      },
    );
    return () => {
      ignore = true;
    };
  }, [range]);

  // Prikaži samo poročilo za trenutno izbrano obdobje (ne zastarelega med nalaganjem).
  const current = range && report?.from === range.from && report.to === range.to ? report : null;

  return (
    <>
      <div className="card">
        <div className="row tabs">
          {PERIODS.map((p) => (
            <button key={p.value} className={period === p.value ? "active" : ""} onClick={() => setPeriod(p.value)}>
              {p.label}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="form-grid">
            <label>
              Od
              <input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            </label>
            <label>
              Do
              <input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
            </label>
          </div>
        )}
      </div>
      <FieldErrors error={error} />
      {!range && <p className="error">Izberi veljavno obdobje: datum »do« ne sme biti pred datumom »od«.</p>}
      {range && !current && !error && <p className="muted">Nalaganje …</p>}
      {current && (
        <p className="muted">
          Prodanih kosov: {current.totalQuantity} · prihodek: {formatEur(current.totalRevenue)}
        </p>
      )}
      {current && current.drinks.length === 0 && <p className="muted">V izbranem obdobju ni prodaje.</p>}
      {current && current.drinks.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th className="num">#</th>
                <th>Pijača</th>
                <th>Kategorija</th>
                <th className="num">Količina</th>
                <th className="num">Prihodek</th>
                <th className="num">Delež</th>
              </tr>
            </thead>
            <tbody>
              {current.drinks.map((d, i) => (
                <tr key={d.drinkId}>
                  <td className="num">{i + 1}</td>
                  <td>{d.name}</td>
                  <td className="muted">{d.category}</td>
                  <td className="num">{d.quantity}</td>
                  <td className="num">{formatEur(d.revenue)}</td>
                  <td className="num">{formatPercent(d.sharePercent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
