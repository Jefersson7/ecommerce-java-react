import { useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined'
import RemoveIcon from '@mui/icons-material/Remove'
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import { getErrorMessage } from '../api/errors'
import { createOrder } from '../api/orders'
import ProductImage from '../components/catalog/ProductImage'
import {
  clearCart,
  lineSubtotal,
  removeItem,
  selectCartCount,
  selectCartItems,
  selectCartSubtotal,
  setQuantity,
} from '../features/cart/cartSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { formatPrice } from '../utils/format'

export default function CartPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const items = useAppSelector(selectCartItems)
  const count = useAppSelector(selectCartCount)
  const subtotal = useAppSelector(selectCartSubtotal)
  const authStatus = useAppSelector((state) => state.auth.status)
  const isAuthenticated = authStatus === 'authenticated'
  const [placing, setPlacing] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  const handlePlaceOrder = async () => {
    if (!isAuthenticated) {
      return
    }
    setPlacing(true)
    setCheckoutError(null)
    try {
      const order = await createOrder(
        items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      )
      dispatch(clearCart())
      navigate(`/orders/${order.id}`, { replace: true, state: { placed: true } })
    } catch (error) {
      setCheckoutError(getErrorMessage(error, 'Unable to place the order. Please try again.'))
    } finally {
      setPlacing(false)
    }
  }

  if (items.length === 0) {
    return (
      <Stack spacing={2} sx={{ py: 8, alignItems: 'center', textAlign: 'center' }}>
        <ShoppingCartOutlinedIcon sx={{ fontSize: 64, color: 'text.secondary' }} />
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
          Your cart is empty
        </Typography>
        <Typography color="text.secondary">
          Browse the catalog and add some products.
        </Typography>
        <Button component={RouterLink} to="/" variant="contained" startIcon={<ArrowBackIcon />}>
          Back to catalog
        </Button>
      </Stack>
    )
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Shopping cart
        </Typography>
        <Typography color="text.secondary">
          {count} {count === 1 ? 'item' : 'items'} in your cart
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 320px' },
          alignItems: 'start',
        }}
      >
        <Stack spacing={2}>
          {items.map((item) => (
            <Paper
              key={item.productId}
              variant="outlined"
              sx={{
                p: 2,
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: '80px minmax(0, 1fr)',
                  sm: '96px minmax(0, 1fr) auto',
                },
                alignItems: 'center',
              }}
            >
              <Box
                component={RouterLink}
                to={`/products/${item.productId}`}
                sx={{ display: 'block', borderRadius: 1, overflow: 'hidden' }}
              >
                <ProductImage src={item.imageUrl} alt={item.name} />
              </Box>

              <Box>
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
                  {item.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatPrice(item.price)} each
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Subtotal:{' '}
                  <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {formatPrice(lineSubtotal(item))}
                  </Box>
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: 'center' }}>
                  <IconButton
                    size="small"
                    aria-label={`Decrease quantity of ${item.name}`}
                    disabled={item.quantity <= 1}
                    onClick={() =>
                      dispatch(
                        setQuantity({ productId: item.productId, quantity: item.quantity - 1 }),
                      )
                    }
                  >
                    <RemoveIcon fontSize="small" />
                  </IconButton>
                  <Typography variant="body1" sx={{ minWidth: 24, textAlign: 'center' }}>
                    {item.quantity}
                  </Typography>
                  <IconButton
                    size="small"
                    aria-label={`Increase quantity of ${item.name}`}
                    disabled={item.quantity >= item.stock}
                    onClick={() =>
                      dispatch(
                        setQuantity({ productId: item.productId, quantity: item.quantity + 1 }),
                      )
                    }
                  >
                    <AddIcon fontSize="small" />
                  </IconButton>
                  {item.quantity >= item.stock && (
                    <Typography variant="caption" color="text.secondary">
                      Max available ({item.stock})
                    </Typography>
                  )}
                </Stack>
              </Box>

              <Box
                sx={{
                  gridColumn: { xs: '1 / -1', sm: 'auto' },
                  display: 'flex',
                  justifyContent: { xs: 'flex-end', sm: 'center' },
                }}
              >
                <IconButton
                  aria-label={`Remove ${item.name} from cart`}
                  onClick={() => dispatch(removeItem(item.productId))}
                >
                  <DeleteOutlineIcon />
                </IconButton>
              </Box>
            </Paper>
          ))}
        </Stack>

        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
            Order summary
          </Typography>
          <Stack spacing={1.5}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography color="text.secondary">Items</Typography>
              <Typography>{count}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography color="text.secondary">Subtotal</Typography>
              <Typography>{formatPrice(subtotal)}</Typography>
            </Box>
            <Divider />
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
                Total
              </Typography>
              <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
                {formatPrice(subtotal)}
              </Typography>
            </Box>
            {checkoutError && <Alert severity="error">{checkoutError}</Alert>}
            {isAuthenticated ? (
              <Button
                variant="contained"
                size="large"
                fullWidth
                onClick={handlePlaceOrder}
                disabled={placing}
              >
                {placing ? (
                  <CircularProgress size={22} color="inherit" aria-label="Placing order" />
                ) : (
                  'Place order'
                )}
              </Button>
            ) : (
              <Button
                component={RouterLink}
                to="/login"
                state={{ from: '/cart' }}
                variant="contained"
                size="large"
                fullWidth
              >
                Sign in to checkout
              </Button>
            )}
            <Button component={RouterLink} to="/" variant="contained" fullWidth>
              Continue shopping
            </Button>
          </Stack>
        </Paper>
      </Box>
    </Stack>
  )
}
