import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  type AuthUser,
  type LoginPayload,
  type RegisterPayload,
} from '../../api/auth'
import { getErrorMessage } from '../../api/errors'

export type AuthStatus = 'checking' | 'authenticated' | 'guest'

export interface AuthState {
  user: AuthUser | null
  status: AuthStatus
}

export const initialAuthState: AuthState = {
  user: null,
  status: 'checking',
}

export const restoreSession = createAsyncThunk('auth/restoreSession', async () => {
  try {
    return await fetchCurrentUser()
  } catch {
    return null
  }
})

export const login = createAsyncThunk(
  'auth/login',
  async (payload: LoginPayload, { rejectWithValue }) => {
    try {
      return await loginUser(payload)
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Unable to sign in. Please try again.'))
    }
  },
)

export const register = createAsyncThunk(
  'auth/register',
  async (payload: RegisterPayload, { rejectWithValue }) => {
    try {
      await registerUser(payload)
      return await loginUser({ email: payload.email, password: payload.password })
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Unable to create your account.'))
    }
  },
)

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await logoutUser()
  } catch {
    // The local session is cleared even if the API is unreachable.
  }
})

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    sessionExpired(state) {
      state.user = null
      state.status = 'guest'
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = 'checking'
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.user = action.payload
        state.status = action.payload ? 'authenticated' : 'guest'
      })
      .addCase(restoreSession.rejected, (state) => {
        state.user = null
        state.status = 'guest'
      })
      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload
        state.status = 'authenticated'
      })
      .addCase(register.fulfilled, (state, action) => {
        state.user = action.payload
        state.status = 'authenticated'
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null
        state.status = 'guest'
      })
      .addCase(logout.rejected, (state) => {
        state.user = null
        state.status = 'guest'
      })
  },
})

export const { sessionExpired } = authSlice.actions
export default authSlice.reducer
