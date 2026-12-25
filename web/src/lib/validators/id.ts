// The largest id the database can hold (a Postgres integer) [A + B + C]
//
// A bigger number can't belong to any record, so it is refused before the
// database sees it. Pages show "not found" for it, the API answers 400.

export const MAX_ID = 2_147_483_647;
