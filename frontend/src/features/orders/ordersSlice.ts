import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage } from '../../api/errors'
import { fetchOrders, type OrderSummary, type OrdersQuery } from '../../api/orders'

export type OrdersStatus = 'idle' | 'loading' | 'succeeded' | 'failed'

export interface OrdersState {
  items: OrderSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  status: OrdersStatus
  error: string | null
  currentRequestId: string | null
}

export const initialOrdersState: OrdersState = {
  items: [],
  page: 0,
  size: 10,
  totalElements: 0,
  totalPages: 0,
  status: 'idle',
  error: null,
  currentRequestId: null,
}

export const loadOrders = createAsyncThunk(
  'orders/loadOrders',
  async (query: OrdersQuery, { rejectWithValue }) => {
    try {
      return await fetchOrders(query)
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Unable to load orders.'))
    }
  },
)

const ordersSlice = createSlice({
  name: 'orders',
  initialState: initialOrdersState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadOrders.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.currentRequestId = action.meta.requestId
      })
      .addCase(loadOrders.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) {
          return
        }
        const page = action.payload
        state.status = 'succeeded'
        state.items = page.content
        state.page = page.page
        state.size = page.size
        state.totalElements = page.totalElements
        state.totalPages = page.totalPages
        state.currentRequestId = null
      })
      .addCase(loadOrders.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) {
          return
        }
        state.status = 'failed'
        state.error =
          (action.payload as string | undefined) ??
          action.error.message ??
          'Unable to load orders.'
        state.currentRequestId = null
      })
  },
})

export default ordersSlice.reducer
