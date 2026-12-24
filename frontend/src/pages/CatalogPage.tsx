import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  MenuItem,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { fetchCategories, type Category } from '../api/catalog'
import CatalogFilters from '../components/catalog/CatalogFilters'
import ProductCard from '../components/catalog/ProductCard'
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_SORT,
  PAGE_SIZE_OPTIONS,
  SORT_OPTIONS,
  parseCatalogQuery,
} from '../features/catalog/catalogQuery'
import { loadProducts } from '../features/catalog/catalogSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'

function ProductGridSkeleton() {
  return (
    <Box
      aria-busy="true"
      aria-label="Loading products"
      sx={{
        display: 'grid',
        gap: 3,
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, 1fr)',
          lg: 'repeat(3, 1fr)',
        },
      }}
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <Card key={index} variant="outlined">
          <Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '4 / 3', height: 'auto' }} />
          <CardContent>
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="text" width="80%" />
            <Skeleton variant="text" width="35%" />
          </CardContent>
        </Card>
      ))}
    </Box>
  )
}

export default function CatalogPage() {
  const dispatch = useAppDispatch()
  const { items, page, size, totalElements, totalPages, status, error } = useAppSelector(
    (state) => state.catalog,
  )
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => parseCatalogQuery(searchParams), [searchParams])

  useEffect(() => {
    dispatch(loadProducts(query))
  }, [dispatch, query])

  const [categories, setCategories] = useState<Category[]>([])
  useEffect(() => {
    let active = true
    fetchCategories()
      .then((data) => {
        if (active) {
          setCategories(data)
        }
      })
      .catch(() => {
        // Categories are optional for filtering; the catalog remains usable without them.
      })
    return () => {
      active = false
    }
  }, [])

  const updateParams = useCallback(
    (updates: Record<string, string | string[] | undefined>, resetPage = true) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(updates)) {
            if (Array.isArray(value)) {
              next.delete(key)
              for (const item of value) {
                if (item !== '') {
                  next.append(key, item)
                }
              }
            } else if (value === undefined || value === '') {
              next.delete(key)
            } else {
              next.set(key, value)
            }
          }
          if (resetPage) {
            next.delete('page')
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const hasActiveFilters = Boolean(
    query.name ||
      query.categories.length > 0 ||
      query.minPrice !== undefined ||
      query.maxPrice !== undefined,
  )

  const handleCategoryToggle = (slug: string) => {
    const selected = new Set(query.categories)
    if (selected.has(slug)) {
      selected.delete(slug)
    } else {
      selected.add(slug)
    }
    updateParams({ category: Array.from(selected) })
  }

  const handlePriceRangeChange = (minPrice: number | undefined, maxPrice: number | undefined) => {
    updateParams({
      minPrice: minPrice !== undefined ? String(minPrice) : undefined,
      maxPrice: maxPrice !== undefined ? String(maxPrice) : undefined,
    })
  }

  const handleSortChange = (value: string) => {
    updateParams({ sort: value === DEFAULT_SORT ? undefined : value })
  }

  const handleClearFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const handlePageChange = (_event: ChangeEvent<unknown>, nextPage: number) => {
    updateParams({ page: nextPage > 1 ? String(nextPage - 1) : undefined }, false)
  }

  const handlePageSizeChange = (nextSize: number) => {
    updateParams({ size: nextSize === DEFAULT_PAGE_SIZE ? undefined : String(nextSize) })
  }

  const isLoading = status === 'idle' || status === 'loading'
  const showingFrom = totalElements === 0 ? 0 : page * size + 1
  const showingTo = Math.min((page + 1) * size, totalElements)

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 3,
        gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 1fr)' },
        alignItems: 'start',
      }}
    >
      <CatalogFilters
        categories={categories}
        selectedCategories={query.categories}
        minPrice={query.minPrice}
        maxPrice={query.maxPrice}
        hasActiveFilters={hasActiveFilters}
        onCategoryToggle={handleCategoryToggle}
        onPriceRangeChange={handlePriceRangeChange}
        onClear={handleClearFilters}
      />

      <Box sx={{ minWidth: 0 }}>
        <Stack spacing={2.5}>
          {status === 'succeeded' && (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              sx={{
                alignItems: { sm: 'center' },
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                rowGap: 2,
              }}
            >
              {totalElements > 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Showing {showingFrom}–{showingTo} of {totalElements} products
                </Typography>
              ) : (
                <Box />
              )}
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <TextField
                  select
                  label="Sort by"
                  size="small"
                  value={query.sort}
                  onChange={(event) => handleSortChange(event.target.value)}
                  sx={{ minWidth: 180 }}
                >
                  {SORT_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Items per page"
                  size="small"
                  value={query.size}
                  onChange={(event) => handlePageSizeChange(Number(event.target.value))}
                  sx={{ minWidth: 150 }}
                >
                  {PAGE_SIZE_OPTIONS.map((option) => (
                    <MenuItem key={option} value={option}>
                      {option}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            </Stack>
          )}

          {status === 'failed' && (
            <Alert
              severity="error"
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => dispatch(loadProducts(query))}
                >
                  Retry
                </Button>
              }
            >
              {error ?? 'Unable to load products.'}
            </Alert>
          )}

          {isLoading && <ProductGridSkeleton />}

          {status === 'succeeded' && items.length === 0 && (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h6" gutterBottom>
                No products found
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                Try adjusting your search or clearing the filters.
              </Typography>
              {hasActiveFilters && (
                <Button variant="contained" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              )}
            </Paper>
          )}

          {status === 'succeeded' && items.length > 0 && (
            <>
              <Box
                sx={{
                  display: 'grid',
                  gap: 3,
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, 1fr)',
                    lg: 'repeat(3, 1fr)',
                  },
                }}
              >
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </Box>

              {totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Pagination
                    color="primary"
                    page={page + 1}
                    count={totalPages}
                    onChange={handlePageChange}
                  />
                </Box>
              )}
            </>
          )}
        </Stack>
      </Box>
    </Box>
  )
}
