import { Link as RouterLink, useLocation } from 'react-router-dom'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material'
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart'
import type { ProductSummary } from '../../api/catalog'
import { addItem } from '../../features/cart/cartSlice'
import { useAppDispatch } from '../../store/hooks'
import { formatPrice } from '../../utils/format'
import ProductImage from './ProductImage'

interface ProductCardProps {
  product: ProductSummary
}

export default function ProductCard({ product }: ProductCardProps) {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const from = `${location.pathname}${location.search}`

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box
        component={RouterLink}
        to={`/products/${product.id}`}
        state={{ from }}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          color: 'inherit',
          textDecoration: 'none',
          '&:hover h2': { textDecoration: 'underline' },
        }}
      >
        <ProductImage src={product.imageUrl} alt={product.name} />
        <CardContent
          sx={{
            width: '100%',
            boxSizing: 'border-box',
            flexGrow: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
          }}
        >
          <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.2 }}>
            {product.category.name}
          </Typography>
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
            {product.name}
          </Typography>
          <Stack
            direction="row"
            spacing={1}
            sx={{ mt: 'auto', pt: 1, alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Typography variant="h6" component="p" sx={{ fontWeight: 700 }}>
              {formatPrice(product.price)}
            </Typography>
            {product.stock === 0 && (
              <Chip label="Out of stock" color="error" size="small" variant="outlined" />
            )}
          </Stack>
        </CardContent>
      </Box>
      <Box sx={{ px: 2, pb: 2 }}>
        <Button
          variant="contained"
          fullWidth
          startIcon={<AddShoppingCartIcon />}
          disabled={product.stock === 0}
          onClick={() => dispatch(addItem({ product }))}
        >
          Add to cart
        </Button>
      </Box>
    </Card>
  )
}
