// Initial schema: all 13 tables (node-pg-migrate) [A]
//
//   users, shop, garment_types, closed_dates, day_capacity,
//   measurement_profiles, orders, order_items, item_photos, payments,
//   order_status_history, sms_outbox, karigar_payouts
//
// Conventions
// - Money is whole rupees in `integer` columns (no paisa, no floats).
// - Statuses are lowercase text guarded by CHECK constraints, not Postgres
//   enums, so adding a status later is a one-line constraint swap.
// - `updated_at` is kept current by the set_updated_at() trigger.
// - Children of an order cascade on delete so test rows clean up in one
//   statement. The app itself never deletes orders: it cancels them.
//
// Never edit this file after it has run on a shared branch. Add a new
// migration with `npm run migrate:create -- <name>` instead.

import { PgLiteral } from 'node-pg-migrate';

/** Item and order lifecycle. Must match src/server/workflow/stateMachine.ts. */
const STATUSES = ['booked', 'cutting', 'stitching', 'ready', 'alteration_requested', 'delivered', 'cancelled'];

const ROLES = ['owner', 'karigar', 'customer'];
const PAYMENT_METHODS = ['cash', 'bank_transfer', 'jazzcash', 'easypaisa'];
const PAYMENT_KINDS = ['advance', 'balance', 'other'];
const SMS_STATUSES = ['pending', 'sent', 'failed'];

/** `'a', 'b'` for use inside CHECK (col IN (...)). Values are constants above, never user input. */
const sqlList = (values) => values.map((v) => `'${v}'`).join(', ');

/**
 * @type {import('node-pg-migrate').ColumnDefinitions}
 */
export const shorthands = {
  created_at: { type: 'timestamptz', notNull: true, default: PgLiteral.create('now()') },
  updated_at: { type: 'timestamptz', notNull: true, default: PgLiteral.create('now()') },
};

/** Tables that get the updated_at trigger. */
const WITH_UPDATED_AT = ['users', 'shop', 'garment_types', 'measurement_profiles', 'orders', 'order_items'];

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.sql(`
    CREATE FUNCTION set_updated_at() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      NEW.updated_at := now();
      RETURN NEW;
    END;
    $$;
  `);

  // -------------------------------------------------------------------------
  // users: owner, karigars and customers. Walk-in customers have no password.
  // -------------------------------------------------------------------------
  pgm.createTable('users', {
    id: 'id',
    name: { type: 'text', notNull: true },
    phone: { type: 'text', notNull: true, unique: true },
    password_hash: { type: 'text' },
    role: { type: 'text', notNull: true },
    is_active: { type: 'boolean', notNull: true, default: true },
    created_at: 'created_at',
    updated_at: 'updated_at',
  });
  pgm.addConstraint('users', 'users_role_check', `CHECK (role IN (${sqlList(ROLES)}))`);
  // Pakistani mobile, stored normalised: 03001234567
  pgm.addConstraint('users', 'users_phone_format', `CHECK (phone ~ '^03[0-9]{9}$')`);
  pgm.addConstraint('users', 'users_name_not_blank', `CHECK (length(trim(name)) > 0)`);
  // Owners and karigars must be able to log in.
  pgm.addConstraint(
    'users',
    'users_staff_have_password',
    `CHECK (role = 'customer' OR password_hash IS NOT NULL)`,
  );
  pgm.createIndex('users', 'role');
  // Fast "search by name" for the owner's customer list.
  pgm.createIndex('users', 'lower(name)', { name: 'users_lower_name_idx' });

  // -------------------------------------------------------------------------
  // shop: exactly one row (id is always 1).
  // -------------------------------------------------------------------------
  pgm.createTable('shop', {
    id: { type: 'smallint', primaryKey: true, default: 1 },
    name: { type: 'text', notNull: true },
    phone: { type: 'text' },
    address: { type: 'text' },
    daily_capacity: { type: 'integer', notNull: true, default: 10 },
    updated_at: 'updated_at',
  });
  pgm.addConstraint('shop', 'shop_single_row', 'CHECK (id = 1)');
  pgm.addConstraint('shop', 'shop_daily_capacity_check', 'CHECK (daily_capacity BETWEEN 0 AND 1000)');

  // -------------------------------------------------------------------------
  // garment_types: what the shop stitches, its measurement fields and rates.
  // field_definitions: [{ "key": "chest", "label": "Chest", "unit": "in" }, ...]
  // -------------------------------------------------------------------------
  pgm.createTable('garment_types', {
    code: { type: 'text', primaryKey: true },
    name: { type: 'text', notNull: true },
    field_definitions: { type: 'jsonb', notNull: true, default: pgm.func(`'[]'::jsonb`) },
    customer_price: { type: 'integer', notNull: true, default: 0 },
    karigar_rate: { type: 'integer', notNull: true, default: 0 },
    is_active: { type: 'boolean', notNull: true, default: true },
    sort_order: { type: 'integer', notNull: true, default: 0 },
    created_at: 'created_at',
    updated_at: 'updated_at',
  });
  pgm.addConstraint('garment_types', 'garment_types_code_format', `CHECK (code ~ '^[a-z][a-z0-9_]{1,39}$')`);
  pgm.addConstraint('garment_types', 'garment_types_fields_array', `CHECK (jsonb_typeof(field_definitions) = 'array')`);
  pgm.addConstraint('garment_types', 'garment_types_money_check', 'CHECK (customer_price >= 0 AND karigar_rate >= 0)');

  // -------------------------------------------------------------------------
  // closed_dates: no orders may be due on these days (Eid, holidays).
  // -------------------------------------------------------------------------
  pgm.createTable('closed_dates', {
    date: { type: 'date', primaryKey: true },
    reason: { type: 'text' },
    created_at: 'created_at',
  });

  // -------------------------------------------------------------------------
  // day_capacity: pieces booked per due date. A row is created on the first
  // booking for that day with the shop's daily_capacity at that moment, then
  // locked FOR UPDATE by the booking transaction.
  // -------------------------------------------------------------------------
  pgm.createTable('day_capacity', {
    date: { type: 'date', primaryKey: true },
    capacity: { type: 'integer', notNull: true },
    booked_pieces: { type: 'integer', notNull: true, default: 0 },
  });
  // Last line of defence against overbooking, even if a service has a bug.
  pgm.addConstraint(
    'day_capacity',
    'day_capacity_bounds',
    'CHECK (capacity >= 0 AND booked_pieces >= 0 AND booked_pieces <= capacity)',
  );

  // -------------------------------------------------------------------------
  // measurement_profiles: one customer can have several per garment
  // (e.g. "Self", "Son") and re-measure over time.
  // -------------------------------------------------------------------------
  pgm.createTable('measurement_profiles', {
    id: 'id',
    customer_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    garment_code: { type: 'text', notNull: true, references: 'garment_types(code)', onUpdate: 'CASCADE' },
    label: { type: 'text', notNull: true, default: 'Self' },
    measurements: { type: 'jsonb', notNull: true, default: pgm.func(`'{}'::jsonb`) },
    notes: { type: 'text' },
    taken_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    created_at: 'created_at',
    updated_at: 'updated_at',
  });
  pgm.addConstraint(
    'measurement_profiles',
    'measurement_profiles_measurements_object',
    `CHECK (jsonb_typeof(measurements) = 'object')`,
  );
  pgm.createIndex('measurement_profiles', ['customer_id', 'garment_code']);

  // -------------------------------------------------------------------------
  // orders: order_no is SB-1001, SB-1002, ... (printed on the slip, used by
  // the QR status page). status is derived from the items by the workflow.
  // -------------------------------------------------------------------------
  pgm.createSequence('order_no_seq', { start: 1001 });
  pgm.createTable('orders', {
    id: 'id',
    order_no: {
      type: 'text',
      notNull: true,
      unique: true,
      default: pgm.func(`'SB-' || nextval('order_no_seq')`),
    },
    customer_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'RESTRICT' },
    booked_on: { type: 'date', notNull: true, default: pgm.func('CURRENT_DATE') },
    due_date: { type: 'date', notNull: true },
    status: { type: 'text', notNull: true, default: 'booked' },
    total: { type: 'integer', notNull: true, default: 0 },
    notes: { type: 'text' },
    // Same key twice = same order (POST /api/orders Idempotency-Key header).
    idempotency_key: { type: 'text', unique: true },
    created_by: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    delivered_at: { type: 'timestamptz' },
    cancelled_at: { type: 'timestamptz' },
    created_at: 'created_at',
    updated_at: 'updated_at',
  });
  pgm.addConstraint('orders', 'orders_status_check', `CHECK (status IN (${sqlList(STATUSES)}))`);
  pgm.addConstraint('orders', 'orders_total_check', 'CHECK (total >= 0)');
  pgm.addConstraint('orders', 'orders_due_after_booking', 'CHECK (due_date >= booked_on)');
  pgm.createIndex('orders', 'customer_id');
  pgm.createIndex('orders', ['status', 'due_date']);
  pgm.createIndex('orders', 'due_date');

  // -------------------------------------------------------------------------
  // order_items: one piece each. Price, karigar rate and measurements are
  // copied at booking so later edits to rates or profiles don't change
  // old orders.
  // -------------------------------------------------------------------------
  pgm.createTable('order_items', {
    id: 'id',
    order_id: { type: 'integer', notNull: true, references: 'orders', onDelete: 'CASCADE' },
    garment_code: { type: 'text', notNull: true, references: 'garment_types(code)', onUpdate: 'CASCADE' },
    profile_id: { type: 'integer', references: 'measurement_profiles', onDelete: 'SET NULL' },
    measurements: { type: 'jsonb', notNull: true, default: pgm.func(`'{}'::jsonb`) },
    karigar_id: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    status: { type: 'text', notNull: true, default: 'booked' },
    price: { type: 'integer', notNull: true },
    karigar_rate: { type: 'integer', notNull: true, default: 0 },
    design_notes: { type: 'text' },
    ready_at: { type: 'timestamptz' },
    created_at: 'created_at',
    updated_at: 'updated_at',
  });
  pgm.addConstraint('order_items', 'order_items_status_check', `CHECK (status IN (${sqlList(STATUSES)}))`);
  pgm.addConstraint('order_items', 'order_items_money_check', 'CHECK (price >= 0 AND karigar_rate >= 0)');
  pgm.addConstraint(
    'order_items',
    'order_items_measurements_object',
    `CHECK (jsonb_typeof(measurements) = 'object')`,
  );
  pgm.createIndex('order_items', 'order_id');
  pgm.createIndex('order_items', ['karigar_id', 'status']);

  // -------------------------------------------------------------------------
  // item_photos: design photos stored on Cloudinary.
  // -------------------------------------------------------------------------
  pgm.createTable('item_photos', {
    id: 'id',
    order_item_id: { type: 'integer', notNull: true, references: 'order_items', onDelete: 'CASCADE' },
    public_id: { type: 'text', notNull: true, unique: true },
    url: { type: 'text', notNull: true },
    width: { type: 'integer' },
    height: { type: 'integer' },
    bytes: { type: 'integer' },
    uploaded_by: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    created_at: 'created_at',
  });
  pgm.addConstraint('item_photos', 'item_photos_bytes_check', 'CHECK (bytes IS NULL OR bytes BETWEEN 0 AND 3145728)');
  pgm.createIndex('item_photos', 'order_item_id');

  // -------------------------------------------------------------------------
  // payments: advance at booking, balance at delivery.
  // -------------------------------------------------------------------------
  pgm.createTable('payments', {
    id: 'id',
    order_id: { type: 'integer', notNull: true, references: 'orders', onDelete: 'CASCADE' },
    amount: { type: 'integer', notNull: true },
    method: { type: 'text', notNull: true, default: 'cash' },
    kind: { type: 'text', notNull: true },
    note: { type: 'text' },
    received_by: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    created_at: 'created_at',
  });
  pgm.addConstraint('payments', 'payments_amount_check', 'CHECK (amount > 0)');
  pgm.addConstraint('payments', 'payments_method_check', `CHECK (method IN (${sqlList(PAYMENT_METHODS)}))`);
  pgm.addConstraint('payments', 'payments_kind_check', `CHECK (kind IN (${sqlList(PAYMENT_KINDS)}))`);
  pgm.createIndex('payments', 'order_id');
  pgm.createIndex('payments', 'created_at');

  // -------------------------------------------------------------------------
  // order_status_history: audit trail. order_item_id is NULL for changes to
  // the whole order (delivered, cancelled).
  // -------------------------------------------------------------------------
  pgm.createTable('order_status_history', {
    id: 'id',
    order_id: { type: 'integer', notNull: true, references: 'orders', onDelete: 'CASCADE' },
    order_item_id: { type: 'integer', references: 'order_items', onDelete: 'CASCADE' },
    from_status: { type: 'text' },
    to_status: { type: 'text', notNull: true },
    changed_by: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    note: { type: 'text' },
    created_at: 'created_at',
  });
  pgm.addConstraint(
    'order_status_history',
    'order_status_history_status_check',
    `CHECK ((from_status IS NULL OR from_status IN (${sqlList(STATUSES)})) AND to_status IN (${sqlList(STATUSES)}))`,
  );
  pgm.createIndex('order_status_history', ['order_id', 'created_at']);

  // -------------------------------------------------------------------------
  // sms_outbox: messages queued by events; a real SMS gateway can drain it.
  // -------------------------------------------------------------------------
  pgm.createTable('sms_outbox', {
    id: 'id',
    order_id: { type: 'integer', references: 'orders', onDelete: 'CASCADE' },
    phone: { type: 'text', notNull: true },
    body: { type: 'text', notNull: true },
    status: { type: 'text', notNull: true, default: 'pending' },
    attempts: { type: 'integer', notNull: true, default: 0 },
    last_error: { type: 'text' },
    created_at: 'created_at',
    sent_at: { type: 'timestamptz' },
  });
  pgm.addConstraint('sms_outbox', 'sms_outbox_status_check', `CHECK (status IN (${sqlList(SMS_STATUSES)}))`);
  pgm.createIndex('sms_outbox', 'created_at', { name: 'sms_outbox_pending_idx', where: `status = 'pending'` });

  // -------------------------------------------------------------------------
  // karigar_payouts: one row per delivered piece (written on order.delivered).
  // -------------------------------------------------------------------------
  pgm.createTable('karigar_payouts', {
    id: 'id',
    order_item_id: { type: 'integer', notNull: true, unique: true, references: 'order_items', onDelete: 'CASCADE' },
    karigar_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'RESTRICT' },
    amount: { type: 'integer', notNull: true },
    earned_on: { type: 'date', notNull: true, default: pgm.func('CURRENT_DATE') },
    paid_at: { type: 'timestamptz' },
    created_at: 'created_at',
  });
  pgm.addConstraint('karigar_payouts', 'karigar_payouts_amount_check', 'CHECK (amount >= 0)');
  pgm.createIndex('karigar_payouts', ['karigar_id', 'earned_on']);

  // -------------------------------------------------------------------------
  // updated_at triggers
  // -------------------------------------------------------------------------
  for (const table of WITH_UPDATED_AT) {
    pgm.sql(`
      CREATE TRIGGER ${table}_set_updated_at
      BEFORE UPDATE ON ${table}
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
  }
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  // Reverse dependency order. Dropping a table drops its triggers and indexes.
  pgm.dropTable('karigar_payouts');
  pgm.dropTable('sms_outbox');
  pgm.dropTable('order_status_history');
  pgm.dropTable('payments');
  pgm.dropTable('item_photos');
  pgm.dropTable('order_items');
  pgm.dropTable('orders');
  pgm.dropSequence('order_no_seq');
  pgm.dropTable('measurement_profiles');
  pgm.dropTable('day_capacity');
  pgm.dropTable('closed_dates');
  pgm.dropTable('garment_types');
  pgm.dropTable('shop');
  pgm.dropTable('users');
  pgm.sql('DROP FUNCTION set_updated_at();');
};
