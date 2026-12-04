// configureStore, both slices pre-registered [A]
//
// One store per browser tab, created in StoreProvider (never a module-level
// singleton, which the server would share between users).
//
//   const user = useAppSelector((s) => s.auth.user);
//   const dispatch = useAppDispatch();

import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import authReducer from '@/store/authSlice';
import ordersReducer from '@/store/ordersSlice';

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      orders: ordersReducer,
    },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
