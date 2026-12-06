import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getTopDrinks } from "../services/reports.js";

export const reportsRouter = Router();

reportsRouter.use(requireAuth, requireRole("MANAGER"));

const MAX_PERIOD_MS = 366 * 24 * 60 * 60 * 1000;

// Polodprto obdobje [from, to) v UTC; meje lokalnega dne določi odjemalec.
const periodQuery = z
  .object({
    from: z.coerce.date("Neveljaven začetek obdobja"),
    to: z.coerce.date("Neveljaven konec obdobja"),
  })
  .refine((p) => p.to > p.from, { message: "Konec obdobja mora biti po začetku", path: ["to"] })
  .refine((p) => p.to.getTime() - p.from.getTime() <= MAX_PERIOD_MS, {
    message: "Obdobje je lahko dolgo največ 366 dni",
    path: ["to"],
  });

reportsRouter.get("/top-drinks", async (req, res) => {
  res.json(await getTopDrinks(periodQuery.parse(req.query)));
});
