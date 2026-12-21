export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://drinkexchange:drinkexchange@localhost:5434/drinkexchange_test";
