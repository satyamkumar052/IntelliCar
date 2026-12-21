import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../api';

const token = localStorage.getItem('token');
const initialState = { user: null, token, loading: Boolean(token), error: null };

export const fetchUser = createAsyncThunk('auth/fetchUser', async (_, { signal }) => {
  const response = await api.get('/auth/me', { signal });
  return response.data.data;
});

function accountAction(name, path, method = 'post') {
  return createAsyncThunk('auth/' + name, async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api[method](path, payload);
      if (!data?.success || !data.data?._id) throw new Error('Invalid response');
      if (data.data.token) localStorage.setItem('token', data.data.token);
      return data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Could not reach IntelliCar. Please try again shortly.');
    }
  });
}

export const loginUser = accountAction('login', '/auth/login');
export const registerUser = accountAction('register', '/auth/register');
export const updateProfile = accountAction('profile', '/auth/profile', 'put');

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout() {
      localStorage.removeItem('token');
      return { user: null, token: null, loading: false, error: null };
    },
  },
  extraReducers(builder) {
    builder.addCase(fetchUser.pending, (state, action) => {
      state.loading = true;
      state.request = action.meta.requestId;
    });
    builder.addCase(fetchUser.fulfilled, (state, action) => {
      if (state.request !== action.meta.requestId) return;
      state.user = action.payload;
      state.error = null;
      state.loading = false;
    });
    builder.addCase(fetchUser.rejected, (state, action) => {
      if (state.request !== action.meta.requestId || action.meta.aborted) return;
      state.loading = false;
      state.error = 'We could not load your garage. Check your connection and try again.';
    });
    for (const action of [loginUser, registerUser, updateProfile]) {
      builder.addCase(action.fulfilled, (state, { payload }) => {
        if (action === updateProfile && state.user?._id !== payload._id) return;
        state.user = payload;
        state.token = payload.token || state.token;
        state.loading = false;
        state.error = null;
      });
    }
  },
});

export const { logout } = authSlice.actions;
export default authSlice.reducer;
