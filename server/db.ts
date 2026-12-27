// UV022 has no application database. main's provider limiter imports `pool`
// lazily for its own REST ledger, which no UV022 producer path uses. Refuse
// loudly if that ever changes instead of connecting to something unintended.
export const pool = {
 connect(): never {
  throw new Error("UV022_APPLICATION_DATABASE_NOT_PRESENT");
 },
};
