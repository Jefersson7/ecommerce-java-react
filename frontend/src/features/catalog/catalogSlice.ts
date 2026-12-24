import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import {
  fetchProducts,
  type ProductQuery,
  type ProductSummary,
} from '../../api/catalog'
import { getErrorMessage } from '../../api/errors'

export type CatalogStatus = 'idle' | 'loading' | 'succeeded' | 'failed'

export interface CatalogState {
  items: ProductSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  status: CatalogStatus
  error: string | null
  currentRequestId: string | null
}

export const initialCatalogState: CatalogState = {
  items: [],
  page: 0,
  size: 0,
  totalElements: 0,
  totalPages: 0,
  status: 'idle',
  error: null,
  currentRequestId: null,
}

export const loadProducts = createAsyncThunk(
  'catalog/loadProducts',
  async (query: ProductQuery, { rejectWithValue }) => {
    try {
      return await fetchProducts(query)
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Unable to load products.'))
    }
  },
)

const catalogSlice = createSlice({
  name: 'catalog',
  initialState: initialCatalogState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadProducts.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.currentRequestId = action.meta.requestId
      })
      .addCase(loadProducts.fulfilled, (state, action) => {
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
      .addCase(loadProducts.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) {
          return
        }
        state.status = 'failed'
        state.error =
          (action.payload as string | undefined) ??
          action.error.message ??
          'Unable to load products.'
        state.currentRequestId = null
      })
  },
})

export default catalogSlice.reducer
