import { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { Money, money } from "../lib/money.js";

export interface Period {
  from: Date;
  to: Date;
}

interface TopDrinkRow {
  drinkId: string;
  name: string;
  category: string;
  quantity: number;
  revenue: Prisma.Decimal;
}

/**
 * Prodaja po pijačah v obdobju [from, to): samo zaključena naročila po `completed_at`,
 * prihodek po zaklenjeni ceni postavke. Vključuje tudi danes deaktivirane pijače.
 */
export async function getTopDrinks({ from, to }: Period) {
  const rows = await prisma.$queryRaw<TopDrinkRow[]>`
    SELECT d.id AS "drinkId", d.name, d.category,
           SUM(oi.quantity)::int AS quantity,
           SUM(oi.quantity * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN drinks d ON d.id = oi.drink_id
    WHERE o.status = 'COMPLETED'
      AND o.completed_at >= ${from} AND o.completed_at < ${to}
    GROUP BY d.id, d.name, d.category
    ORDER BY quantity DESC, revenue DESC, d.name ASC`;

  const totalQuantity = rows.reduce((sum, r) => sum + r.quantity, 0);
  const totalRevenue = rows.reduce((sum, r) => sum.plus(r.revenue), new Money(0));

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    totalQuantity,
    totalRevenue: money(totalRevenue),
    drinks: rows.map((r) => ({
      drinkId: r.drinkId,
      name: r.name,
      category: r.category,
      quantity: r.quantity,
      revenue: money(r.revenue),
      sharePercent: new Money(r.quantity).div(totalQuantity).mul(100).toDecimalPlaces(2).toNumber(),
    })),
  };
}
