import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LivePrice } from "../components/LivePrice";
import { PriceChange } from "../components/PriceChange";
import { formatEur } from "../lib/api";
import { CATEGORY_PARAM, loadPriceList, resolveCategory } from "../lib/categories";
import { usePolling } from "../lib/usePolling";

const REFRESH_MS = 2_000;

export function PriceListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get(CATEGORY_PARAM);
  // Nova izbira spremeni `load`, zato usePolling takoj naloži filtriran cenik.
  const load = useCallback(() => loadPriceList(selected), [selected]);
  const { data, error, updatedAt } = usePolling(load, REFRESH_MS);

  const categories = data?.categories ?? [];
  const active = resolveCategory(categories, selected);
  const drinks = data?.drinks;

  const select = (category: string | null) =>
    setSearchParams(category === null ? {} : { [CATEGORY_PARAM]: category }, { replace: true });

  return (
    <>
      <div className="row">
        <h1>Borzni cenik</h1>
        <span className="spacer" />
        {updatedAt && (
          <span className="muted">Osveženo ob {updatedAt.toLocaleTimeString("sl-SI")}</span>
        )}
      </div>
      {categories.length > 1 && (
        <div className="row tabs" role="group" aria-label="Kategorije">
          {[null, ...categories].map((category) => (
            <button
              key={category ?? ""}
              className={active === category ? "active" : ""}
              aria-pressed={active === category}
              onClick={() => select(category)}
            >
              {category ?? "Vse"}
            </button>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {!drinks && !error && <p className="muted">Nalaganje …</p>}
      {drinks && drinks.length === 0 && <p className="muted">Trenutno ni aktivnih pijač.</p>}
      {drinks && drinks.length > 0 && (
        <div className="ticker-grid">
          {drinks.map((d) => (
            <Link key={d.id} to={`/pijace/${d.id}`} className="card ticker">
              <div className="row">
                <strong>{d.name}</strong>
                <span className="spacer" />
                <span className="badge">{d.category}</span>
              </div>
              <LivePrice price={d.currentPrice} />
              <PriceChange change={d.change} percent={d.changePercent} />
              <div className="muted small">Osnovna cena {formatEur(d.basePrice)}</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
