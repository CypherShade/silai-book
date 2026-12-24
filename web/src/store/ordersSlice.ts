// Board thunks (createAsyncThunk) [C]
//
// Shared client state of the orders board: the orders on it, whether it is
// loading, and which piece is being saved.
//
//   fetchBoard(filters)    GET /api/orders, one request for the whole board
//   moveItem(...)          PATCH /api/orders/:id/items/:itemId/status
//   assignItem(...)        PATCH /api/orders/:id/items/:itemId/karigar
//
// A card moves to another column because its order's status in this state
// changes after the server said yes. Nothing moves before that.

import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, errorMessage } from '@/lib/apiClient';
import { ORDER_STATUSES, type OrderListItem } from '@/lib/validators/order';
import type { AssignResult } from '@/lib/validators/karigar';
import type { ItemStatusResult } from '@/lib/validators/workflow';

export interface BoardFilters {
  /** '' means every column. */
  status: string;
  /** YYYY-MM-DD or ''. */
  due: string;
  /** Karigar id or ''. */
  karigar: string;
  /** Part of an order number or phone. */
  search: string;
}

export const NO_FILTERS: BoardFilters = { status: '', due: '', karigar: '', search: '' };

/** GET /api/orders returns at most this many orders, so a full answer may not be everything. */
export const COLUMN_LIMIT = 100;

export interface OrdersState {
  orders: OrderListItem[];
  /** 'idle' before the first load. */
  status: 'idle' | 'loading' | 'ready' | 'failed';
  error: string | null;
  /** The newest fetchBoard call. Answers of older ones are ignored. */
  latestRequest: string | null;
  /** The piece being moved or assigned, to disable its buttons. */
  savingItemId: number | null;
  /** Why the last move or assignment was refused. */
  actionError: string | null;
}

const initialState: OrdersState = {
  orders: [],
  status: 'idle',
  error: null,
  latestRequest: null,
  savingItemId: null,
  actionError: null,
};

async function loadOrders(filters: BoardFilters): Promise<OrderListItem[]> {
  const { orders } = await api.get<{ orders: OrderListItem[] }>(`/orders?${new URLSearchParams({ ...filters })}`);
  return orders;
}

/**
 * One request for the whole board. The API returns at most 100 orders, oldest
 * due date first. If all 100 come back, old delivered orders may have pushed
 * out current ones, so only then it asks again, once per column.
 */
export const fetchBoard = createAsyncThunk<OrderListItem[], BoardFilters, { rejectValue: string }>(
  'orders/fetchBoard',
  async (filters, { rejectWithValue }) => {
    try {
      const orders = await loadOrders(filters);
      if (filters.status || orders.length < COLUMN_LIMIT) return orders;

      const columns = await Promise.all(ORDER_STATUSES.map((status) => loadOrders({ ...filters, status })));
      // An order that moved between two of the requests can come back twice: keep one.
      const byId = new Map(columns.flat().map((o) => [o.id, o]));
      return [...byId.values()];
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

export const moveItem = createAsyncThunk<
  ItemStatusResult,
  { orderId: number; itemId: number; status: string },
  { rejectValue: string }
>('orders/moveItem', async ({ orderId, itemId, status }, { rejectWithValue }) => {
  try {
    return await api.patch<ItemStatusResult>(`/orders/${orderId}/items/${itemId}/status`, { status });
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

export const assignItem = createAsyncThunk<
  AssignResult,
  { orderId: number; itemId: number; karigarId: number | null },
  { rejectValue: string }
>('orders/assignItem', async ({ orderId, itemId, karigarId }, { rejectWithValue }) => {
  try {
    return await api.patch<AssignResult>(`/orders/${orderId}/items/${itemId}/karigar`, { karigarId });
  } catch (err) {
    return rejectWithValue(errorMessage(err));
  }
});

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBoard.pending, (state, action) => {
        state.status = 'loading';
        state.error = null;
        state.latestRequest = action.meta.requestId;
      })
      .addCase(fetchBoard.fulfilled, (state, action) => {
        if (state.latestRequest !== action.meta.requestId) return;
        state.status = 'ready';
        state.orders = action.payload;
      })
      .addCase(fetchBoard.rejected, (state, action) => {
        if (state.latestRequest !== action.meta.requestId) return;
        state.status = 'failed';
        state.error = action.payload ?? 'Something went wrong';
      })
      .addCase(moveItem.fulfilled, (state, action) => {
        const { item, order } = action.payload;
        const saved = state.orders.find((o) => o.id === order.id);
        if (!saved) return;
        saved.status = order.status; // this is what moves the card to another column
        const piece = saved.items.find((i) => i.id === item.id);
        if (piece) piece.status = item.status;
      })
      .addCase(assignItem.fulfilled, (state, action) => {
        const { item } = action.payload;
        const piece = state.orders.flatMap((o) => o.items).find((i) => i.id === item.id);
        if (piece) piece.karigar = item.karigar;
      });

    // Saving a piece works the same for both actions.
    for (const thunk of [moveItem, assignItem] as const) {
      builder
        .addCase(thunk.pending, (state, action) => {
          state.savingItemId = action.meta.arg.itemId;
          state.actionError = null;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.savingItemId = null;
          state.actionError = action.payload ?? 'Something went wrong';
        });
    }
    // Matchers must come after every addCase.
    builder.addMatcher(
      (action) => moveItem.fulfilled.match(action) || assignItem.fulfilled.match(action),
      (state) => {
        state.savingItemId = null;
      },
    );
  },
});

export default ordersSlice.reducer;
