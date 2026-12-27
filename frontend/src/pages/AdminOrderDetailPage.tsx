import { useEffect, useState } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { cancelOrder, fetchOrder, type Order } from '../api/orders'
import { getErrorMessage, isNotFoundError } from '../api/errors'
import ProductImage from '../components/catalog/ProductImage'
import { showNotification } from '../features/notifications/notificationsSlice'
import { useAppDispatch } from '../store/hooks'
import { ORDER_STATUS_META } from '../features/orders/orderStatus'
import { formatDateTime, formatPrice } from '../utils/format'
import BackButton from '../components/BackButton'

type LoadStatus = 'loading' | 'succeeded' | 'failed'

function AdminOrderDetailSkeleton() {
  return (
    <Stack spacing={3} aria-busy="true" aria-label="Loading order">
      <Skeleton variant="text" width={140} />
      <Skeleton variant="rounded" height={160} />
      <Skeleton variant="rounded" height={220} />
    </Stack>
  )
}

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const [order, setOrder] = useState<Order | null>(null)
  const [status, setStatus] = useState<LoadStatus>(id ? 'loading' : 'failed')
  const [notFound, setNotFound] = useState(!id)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (!id) {
      return
    }

    let active = true

    fetchOrder(id)
      .then((data) => {
        if (active) {
          setOrder(data)
          setStatus('succeeded')
        }
      })
      .catch((err: unknown) => {
        if (!active) {
          return
        }
        if (!isNotFoundError(err)) {
          dispatch(
            showNotification({
              message: getErrorMessage(err, 'Unable to load this order.'),
              severity: 'error',
            }),
          )
          navigate('/admin/orders', { replace: true })
          return
        }
        setNotFound(true)
        setStatus('failed')
      })

    return () => {
      active = false
    }
  }, [dispatch, id, navigate])

  const handleCancel = async () => {
    if (!id) {
      return
    }
    setCancelling(true)
    try {
      const updated = await cancelOrder(id)
      setOrder(updated)
      dispatch(
        showNotification({
          message: 'Order cancelled and stock restored',
          severity: 'success',
        }),
      )
    } catch (err: unknown) {
      dispatch(
        showNotification({
          severity: 'error',
          message: getErrorMessage(err, 'Unable to cancel the order.'),
        }),
      )
    } finally {
      setCancelling(false)
    }
  }

  if (status === 'loading') {
    return <AdminOrderDetailSkeleton />
  }

  if (status === 'failed' && notFound) {
    return (
      <Stack spacing={2} sx={{ py: 4, alignItems: 'flex-start' }}>
        <Typography variant="h4" component="h2" sx={{ fontWeight: 700 }}>
          Order not found
        </Typography>
        <Typography color="text.secondary">The order you are looking for does not exist.</Typography>
        <Button component={RouterLink} to="/admin/orders" variant="contained" startIcon={<ArrowBackIcon />}>
          Back to orders
        </Button>
      </Stack>
    )
  }

  if (!order) {
    return null
  }

  const meta = ORDER_STATUS_META[order.status]
  const totalQuantity = order.items.reduce((total, item) => total + item.quantity, 0)

  return (
    <Stack spacing={3}>
      <Box>
        <BackButton to="/admin/orders">Back to orders</BackButton>
      </Box>

      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Box>
            <Typography variant="h4" component="h2" sx={{ fontWeight: 700 }}>
              Order #{order.id}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Placed on {formatDateTime(order.createdAt)}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Chip label={meta.label} color={meta.color} />
            <Typography variant="h5" component="p" sx={{ fontWeight: 700 }}>
              {formatPrice(order.total)}
            </Typography>
          </Stack>
        </Stack>

        <Divider sx={{ my: 2 }} />

        <Typography variant="subtitle2" color="text.secondary">
          Customer
        </Typography>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {order.customer.name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {order.customer.email}
        </Typography>

        {order.status === 'PENDING' && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2.5 }}>
            <Button
              variant="contained"
              color="error"
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? (
                <CircularProgress size={20} color="inherit" aria-label="Cancelling order" />
              ) : (
                'Cancel order'
              )}
            </Button>
          </Stack>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
          Items
        </Typography>
        <Stack spacing={2} divider={<Divider flexItem />}>
          {order.items.map((item) => (
            <Stack key={item.productId} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 72, flexShrink: 0, borderRadius: 1, overflow: 'hidden' }}>
                <ProductImage src={item.imageUrl} alt={item.productName} />
              </Box>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography
                  component={RouterLink}
                  to={`/products/${item.productId}`}
                  variant="subtitle1"
                  sx={{
                    fontWeight: 600,
                    color: 'inherit',
                    textDecoration: 'none',
                    '&:hover': { textDecoration: 'underline' },
                  }}
                >
                  {item.productName}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatPrice(item.unitPrice)} × {item.quantity}
                </Typography>
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                {formatPrice(item.subtotal)}
              </Typography>
            </Stack>
          ))}
        </Stack>

        <Divider sx={{ my: 2 }} />

        <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 1 }}>
          <Typography color="text.secondary">Items</Typography>
          <Typography>{totalQuantity}</Typography>
        </Stack>
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
            Total
          </Typography>
          <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
            {formatPrice(order.total)}
          </Typography>
        </Stack>
      </Paper>
    </Stack>
  )
}
