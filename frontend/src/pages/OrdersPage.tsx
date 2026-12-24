import { useEffect } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import { ORDER_STATUS_META } from '../features/orders/orderStatus'
import { loadOrders } from '../features/orders/ordersSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { formatDateTime, formatPrice } from '../utils/format'

const ORDERS_PAGE_SIZE = 10

function parsePage(value: string | null): number {
  if (value === null) {
    return 0
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0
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

export default function OrdersPage() {
  const dispatch = useAppDispatch()
  const { items, totalElements, totalPages, status, error } = useAppSelector(
    (state) => state.orders,
  )
  const [searchParams, setSearchParams] = useSearchParams()
  const page = parsePage(searchParams.get('page'))

  useEffect(() => {
    dispatch(loadOrders({ page, size: ORDERS_PAGE_SIZE }))
  }, [dispatch, page])

  const handlePageChange = (_event: unknown, nextPage: number) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (nextPage <= 1) {
          next.delete('page')
        } else {
          next.set('page', String(nextPage - 1))
        }
        return next
      },
      { replace: true },
    )
  }

  const isLoading = status === 'idle' || status === 'loading'

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          My orders
        </Typography>
        <Typography color="text.secondary">
          Review the orders you have placed and confirm pending ones.
        </Typography>
      </Box>

      {status === 'failed' && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => dispatch(loadOrders({ page, size: ORDERS_PAGE_SIZE }))}
            >
              Retry
            </Button>
          }
        >
          {error ?? 'Unable to load orders.'}
        </Alert>
      )}

      {isLoading && <OrdersSkeleton />}

      {status === 'succeeded' && items.length === 0 && (
        <Stack spacing={2} sx={{ py: 6, alignItems: 'center', textAlign: 'center' }}>
          <ReceiptLongOutlinedIcon sx={{ fontSize: 56, color: 'text.secondary' }} />
          <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
            No orders yet
          </Typography>
          <Typography color="text.secondary">
            When you place an order it will appear here.
          </Typography>
          <Button component={RouterLink} to="/" variant="contained" startIcon={<ArrowBackIcon />}>
            Back to catalog
          </Button>
        </Stack>
      )}

      {status === 'succeeded' && items.length > 0 && (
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
                      Placed on {formatDateTime(order.createdAt)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
                      {formatPrice(order.total)}
                    </Typography>
                    <Button
                      variant="contained"
                      component={RouterLink}
                      to={`/orders/${order.id}`}
                    >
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
                onChange={handlePageChange}
              />
            </Box>
          )}
        </>
      )}
    </Stack>
  )
}
