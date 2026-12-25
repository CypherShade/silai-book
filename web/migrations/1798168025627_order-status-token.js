// orders.status_token: the secret in the slip's QR link
//
// The public status page (status-lookup) finds an order by this random value
// only. Order numbers run in sequence and phone digits are easy to know, so
// neither can open the page. Orders that already exist each get their own
// value; their old slips have to be printed again.

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.addColumn('orders', {
    status_token: { type: 'uuid', notNull: true, unique: true, default: pgm.func('gen_random_uuid()') },
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  pgm.dropColumn('orders', 'status_token');
};
