// Board thunks (createAsyncThunk) [C]
//
// Placeholder from Wave 0 so the store can register this slice.
// Tehreem: replace the state and add the board thunks (fetch orders,
// move item status) here.

import { createSlice } from '@reduxjs/toolkit';

export interface OrdersState {
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
}

const initialState: OrdersState = { status: 'idle', error: null };

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {},
});

export default ordersSlice.reducer;
