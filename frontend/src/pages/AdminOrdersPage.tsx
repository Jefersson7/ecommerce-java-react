import { useEffect, useMemo } from 'react'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { OrderStatus } from '../api/orders'
import { showNotification } from '../features/notifications/notificationsSlice'
import { ORDER_STATUS_META } from '../features/orders/orderStatus'
import { loadOrders } from '../features/orders/ordersSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { formatDateTime, formatPrice } from '../utils/format'

const PAGE_SIZE = 10

function parsePage(value: string | null): number {
  if (value === null) {
    return 0
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0
}

function parseStatus(value: string | null): OrderStatus | 'ALL' {
  return value === 'PENDING' || value === 'CONFIRMED' || value === 'CANCELLED' ? value : 'ALL'
}

function OrdersSkeleton() {
  return (
    <Stack spacing={2} aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: 3 }).map((_, index) => (
        <Paper key={index} variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
            <Box sx={{ flexGrow: 1 }}>
              <Skeleton variant="text" width="35%" height={32} />
              <Skeleton variant="text" width="50%" />
            </Box>
            <Skeleton variant="rounded" width={96} height={36} />
          </Stack>
        </Paper>
      ))}
    </Stack>
  )
}

export default function AdminOrdersPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { items, totalElements, totalPages, status: loadStatus } = useAppSelector(
    (state) => state.orders,
  )
  const [searchParams, setSearchParams] = useSearchParams()
  const filterStatus = parseStatus(searchParams.get('status'))
  const page = parsePage(searchParams.get('page'))

  const query = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      status: filterStatus === 'ALL' ? undefined : filterStatus,
    }),
    [page, filterStatus],
  )

  useEffect(() => {
    let active = true
    dispatch(loadOrders(query))
      .unwrap()
      .catch((message: unknown) => {
        if (!active) {
          return
        }
        dispatch(
          showNotification({
            severity: 'error',
            message: typeof message === 'string' ? message : 'Unable to load orders.',
          }),
        )
        navigate('/', { replace: true })
      })
    return () => {
      active = false
    }
  }, [dispatch, navigate, query])

  const updateParams = (updates: { status?: OrderStatus | 'ALL'; page?: number }) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (updates.status !== undefined) {
          if (updates.status === 'ALL') {
            next.delete('status')
          } else {
            next.set('status', updates.status)
          }
          next.delete('page')
        }
        if (updates.page !== undefined) {
          if (updates.page === 0) {
            next.delete('page')
          } else {
            next.set('page', String(updates.page))
          }
        }
        return next
      },
      { replace: true },
    )
  }

  const isLoading = loadStatus === 'idle' || loadStatus === 'loading'

  return (
    <Stack spacing={3}>
      <TextField
        select
        label="Status"
        size="small"
        value={filterStatus}
        onChange={(event) => updateParams({ status: event.target.value as OrderStatus | 'ALL' })}
        sx={{ minWidth: 180, alignSelf: 'flex-start' }}
      >
        <MenuItem value="ALL">All statuses</MenuItem>
        <MenuItem value="PENDING">Pending</MenuItem>
        <MenuItem value="CONFIRMED">Confirmed</MenuItem>
        <MenuItem value="CANCELLED">Cancelled</MenuItem>
      </TextField>

      {isLoading && <OrdersSkeleton />}

      {loadStatus === 'succeeded' && items.length === 0 && (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No orders found
          </Typography>
          <Typography color="text.secondary">
            {filterStatus === 'ALL'
              ? 'Orders placed by customers will appear here.'
              : 'Try a different status filter.'}
          </Typography>
        </Paper>
      )}

      {loadStatus === 'succeeded' && items.length > 0 && (
        <>
          <Typography variant="body2" color="text.secondary">
            {totalElements} {totalElements === 1 ? 'order' : 'orders'}
          </Typography>
          <Stack spacing={2}>
            {items.map((order) => {
              const meta = ORDER_STATUS_META[order.status]
              return (
                <Paper
                  key={order.id}
                  variant="outlined"
                  sx={{
                    p: 2.5,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    gap: 2,
                    alignItems: { sm: 'center' },
                    justifyContent: 'space-between',
                  }}
                >
                  <Stack spacing={0.5}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                      <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                        Order #{order.id}
                      </Typography>
                      <Chip label={meta.label} color={meta.color} size="small" />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {order.customer.name} · {order.customer.email}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Placed on {formatDateTime(order.createdAt)} · {order.itemCount}{' '}
                      {order.itemCount === 1 ? 'item' : 'items'}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
                      {formatPrice(order.total)}
                    </Typography>
                    <Button variant="contained" component={RouterLink} to={`/admin/orders/${order.id}`}>
                      View details
                    </Button>
                  </Stack>
                </Paper>
              )
            })}
          </Stack>

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <Pagination
                color="primary"
                page={page + 1}
                count={totalPages}
                onChange={(_event, nextPage) => updateParams({ page: nextPage - 1 })}
              />
            </Box>
          )}
        </>
      )}
    </Stack>
  )
}
