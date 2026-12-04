// Auth slice [A]
//
// Holds the logged-in user for Client Components (UserMenu, forms).
// The root layout preloads it from the session cookie, so there is no
// "logged out" flash on page load. The cookie itself stays httpOnly: this
// slice never sees the token.

import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api, errorMessage } from '@/lib/apiClient';
import type { ChangePasswordInput, LoginInput, PublicUser, RegisterInput, SessionUser } from '@/lib/validators/auth';

/** From the cookie we know id, name and role; phone arrives after login or /me. */
export type AuthUser = SessionUser & { phone?: string };

export interface AuthState {
  user: AuthUser | null;
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
}

const initialState: AuthState = { user: null, status: 'idle', error: null };

export const login = createAsyncThunk<PublicUser, LoginInput, { rejectValue: string }>(
  'auth/login',
  async (input, { rejectWithValue }) => {
    try {
      return (await api.post<{ user: PublicUser }>('/auth/login', input)).user;
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

export const register = createAsyncThunk<PublicUser, RegisterInput, { rejectValue: string }>(
  'auth/register',
  async (input, { rejectWithValue }) => {
    try {
      return (await api.post<{ user: PublicUser }>('/auth/register', input)).user;
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

export const logout = createAsyncThunk('auth/logout', async () => {
  // Even if the request fails, forget the user locally.
  await api.post('/auth/logout').catch(() => {});
});

export const fetchMe = createAsyncThunk<PublicUser | null>('auth/fetchMe', async () => {
  try {
    return (await api.get<{ user: PublicUser }>('/auth/me')).user;
  } catch {
    return null;
  }
});

export const changePassword = createAsyncThunk<void, ChangePasswordInput, { rejectValue: string }>(
  'auth/changePassword',
  async (input, { rejectWithValue }) => {
    try {
      await api.patch('/auth/password', input);
    } catch (err) {
      return rejectWithValue(errorMessage(err));
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<AuthUser | null>) {
      state.user = action.payload;
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    for (const thunk of [login, register] as const) {
      builder
        .addCase(thunk.pending, (state) => {
          state.status = 'loading';
          state.error = null;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.status = 'idle';
          state.user = action.payload;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.status = 'failed';
          state.error = action.payload ?? 'Something went wrong';
        });
    }
    builder
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.status = 'idle';
      })
      .addCase(fetchMe.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  },
});

export const { setUser, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
