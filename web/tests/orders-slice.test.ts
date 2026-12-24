// Board state [C]: loading the columns, moving and assigning pieces
//
// Runs the real thunks and reducer in a real store. Only fetch() is faked.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '@/store';
import { assignItem, fetchBoard, moveItem, NO_FILTERS } from '@/store/ordersSlice';

const order = (id: number, status: string) => ({
  id,
  orderNo: `SB-${1000 + id}`,
  status,
  items: [{ id: id * 10, garmentName: 'Kurta', status, karigar: null }],
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
let store: ReturnType<typeof makeStore>;
const board = () => store.getState().orders;

/** The fake API: like the real one, it filters by status and returns at most 100 orders. */
const fakeApi = (all: ReturnType<typeof order>[]) => async (url: string) => {
  const status = new URL(url, 'http://test').searchParams.get('status');
  return json({ orders: all.filter((o) => !status || o.status === status).slice(0, 100) });
};

beforeEach(() => {
  store = makeStore();
  fetchMock.mockReset().mockImplementation(fakeApi([order(1, 'booked'), order(2, 'cutting')]));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('fetchBoard', () => {
  it('loads every column with one request', async () => {
    await store.dispatch(fetchBoard(NO_FILTERS));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(board().status).toBe('ready');
    expect(board().orders.map((o) => o.id)).toEqual([1, 2]);
  });

  it('asks again per column when the answer is full, so old delivered orders never push out current ones', async () => {
    const delivered = Array.from({ length: 100 }, (_, i) => order(i + 1, 'delivered'));
    fetchMock.mockImplementation(fakeApi([...delivered, order(500, 'cutting')]));
    await store.dispatch(fetchBoard(NO_FILTERS));
    expect(fetchMock).toHaveBeenCalledTimes(8);
    expect(board().orders).toHaveLength(101);
    expect(board().orders.find((o) => o.id === 500)).toMatchObject({ status: 'cutting' });
  });

  it('with a status filter asks for that column only, and sends the other filters', async () => {
    await store.dispatch(fetchBoard({ status: 'cutting', due: '2026-12-30', karigar: '5', search: '0300' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/orders?status=cutting&due=2026-12-30&karigar=5&search=0300');
  });

  it('keeps the error message of a failed load', async () => {
    fetchMock.mockImplementation(async () => json({ error: { code: 'X', message: 'Database is asleep' } }, 500));
    await store.dispatch(fetchBoard(NO_FILTERS));
    expect(board()).toMatchObject({ status: 'failed', error: 'Database is asleep' });
  });

  it('ignores the answer of an older search that arrives late', async () => {
    let answerOld: (res: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)));
    const old = store.dispatch(fetchBoard({ ...NO_FILTERS, status: 'booked' }));
    await store.dispatch(fetchBoard({ ...NO_FILTERS, status: 'cutting' }));
    answerOld(json({ orders: [order(1, 'booked')] }));
    await old;
    expect(board().orders.map((o) => o.id)).toEqual([2]);
  });
});

describe('moveItem and assignItem', () => {
  beforeEach(async () => {
    await store.dispatch(fetchBoard(NO_FILTERS));
  });

  it('moves the piece and the order once the server agrees', async () => {
    fetchMock.mockImplementation(async () =>
      json({ item: { id: 10, status: 'cutting' }, order: { id: 1, orderNo: 'SB-1001', status: 'cutting' } }),
    );
    const moving = store.dispatch(moveItem({ orderId: 1, itemId: 10, status: 'cutting' }));
    expect(board().savingItemId).toBe(10);
    expect(board().orders[0]!.status).toBe('booked');
    await moving;
    expect(board().savingItemId).toBeNull();
    expect(board().orders[0]).toMatchObject({ status: 'cutting', items: [{ id: 10, status: 'cutting' }] });
  });

  it('leaves the card where it is when the server refuses', async () => {
    fetchMock.mockImplementation(async () =>
      json({ error: { code: 'INVALID_TRANSITION', message: 'Cannot move item from Booked to Ready' } }, 422),
    );
    await store.dispatch(moveItem({ orderId: 1, itemId: 10, status: 'ready' }));
    expect(board()).toMatchObject({ savingItemId: null, actionError: 'Cannot move item from Booked to Ready' });
    expect(board().orders[0]!.status).toBe('booked');
  });

  it('shows the new karigar on the piece', async () => {
    fetchMock.mockImplementation(async () => json({ item: { id: 10, karigar: { id: 5, name: 'c-Javed' } } }));
    await store.dispatch(assignItem({ orderId: 1, itemId: 10, karigarId: 5 }));
    expect(board().orders[0]!.items[0]!.karigar).toEqual({ id: 5, name: 'c-Javed' });
  });
});
