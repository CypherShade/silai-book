// Zod: customers [B]
//
// Shared by the owner's customer forms (React Hook Form + zodResolver) and the
// /api/customers Route Handlers, so the browser and the server apply exactly
// the same rules. Also holds the types the pages and the API return.
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';
import { MAX_ID } from '@/lib/validators/id';
import { phoneSchema } from '@/lib/validators/auth';

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

/**
 * POST /api/customers (add a walk-in) and PUT /api/customers/:id (edit).
 * Walk-ins have no password: they can register later with the same phone
 * once the shop activates the account.
 */
export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Enter the customer name').max(80, 'Name is too long'),
  phone: phoneSchema,
});
export type CustomerInput = z.input<typeof customerSchema>;
export type CustomerData = z.output<typeof customerSchema>;

/** ?search= on GET /api/customers. Empty means "newest customers first". */
export const customerSearchSchema = z.string().trim().max(50, 'Search is too long').catch('');

/** The :id in /api/customers/:id. "abc", "0" and "-1" are refused with 400. */
export const customerIdSchema = z.coerce
  .number({ error: 'Customer id must be a number' })
  .int('Customer id must be a whole number')
  .positive('Customer id must be a whole number')
  .max(MAX_ID, 'Customer id is too large');

// ---------------------------------------------------------------------------
// What the API and the services return (camelCase)
// ---------------------------------------------------------------------------

export interface Customer {
  id: number;
  name: string;
  phone: string;
  /** Added by the shop and has no password yet. */
  isWalkIn: boolean;
  isActive: boolean;
  createdAt: string;
}

/** One row of the customer list. */
export interface CustomerListItem extends Customer {
  orderCount: number;
  balanceDue: number;
}

/** Part of the Customers page. `customers` has a limit, `count` and `total` don't. */
export interface CustomerGroup {
  count: number;
  /** What they owe together. */
  total: number;
  customers: CustomerListItem[];
}

export interface CustomerGroups {
  owing: CustomerGroup;
  settled: CustomerGroup;
}

export interface CustomerOrder {
  id: number;
  orderNo: string;
  bookedOn: string;
  dueDate: string;
  status: string;
  pieces: number;
  total: number;
  paid: number;
  balance: number;
}

export interface CustomerProfileSummary {
  id: number;
  garmentCode: string;
  garmentName: string;
  label: string;
  takenAt: string;
}

export interface CustomerDetail extends Customer {
  orderCount: number;
  /** Sum of all payments received from this customer. */
  totalSpent: number;
  /** What is still owed on orders that are not cancelled. */
  balanceDue: number;
  orders: CustomerOrder[];
  profiles: CustomerProfileSummary[];
}
