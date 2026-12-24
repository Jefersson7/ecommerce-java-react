import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { fetchProduct, type Product } from '../api/catalog'
import { getErrorMessage, isNotFoundError } from '../api/errors'
import ProductImage from '../components/catalog/ProductImage'
import { formatPrice } from '../utils/format'

type LoadStatus = 'loading' | 'succeeded' | 'failed'

interface ProductLocationState {
  from?: string
}

function DetailSkeleton() {
  return (
    <Box
      aria-busy="true"
      aria-label="Loading product"
      sx={{
        display: 'grid',
        gap: { xs: 3, md: 5 },
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
      }}
    >
      <Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '4 / 3', height: 'auto', borderRadius: 2 }} />
      <Box>
        <Skeleton variant="text" width="30%" />
        <Skeleton variant="text" width="80%" height={56} />
        <Skeleton variant="text" width="25%" height={44} />
        <Skeleton variant="text" width="40%" />
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton variant="text" width="60%" />
      </Box>
    </Box>
  )
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const from = (location.state as ProductLocationState | null)?.from ?? '/'

  const [product, setProduct] = useState<Product | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!id) {
      setNotFound(true)
      setStatus('failed')
      return
    }

    let active = true
    setStatus('loading')
    setNotFound(false)
    setError(null)

    fetchProduct(id)
      .then((data) => {
        if (active) {
          setProduct(data)
          setStatus('succeeded')
        }
      })
      .catch((err: unknown) => {
        if (!active) {
          return
        }
        if (isNotFoundError(err)) {
          setNotFound(true)
        } else {
          setError(getErrorMessage(err, 'Unable to load this product.'))
        }
        setStatus('failed')
      })

    return () => {
      active = false
    }
  }, [id, reloadKey])

  if (status === 'loading') {
    return <DetailSkeleton />
  }

  if (status === 'failed' && notFound) {
    return (
      <Stack spacing={2} sx={{ py: 4, alignItems: 'flex-start' }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Product not found
        </Typography>
        <Typography color="text.secondary">
          The product you are looking for does not exist or is no longer available.
        </Typography>
        <Button component={RouterLink} to="/" variant="contained" startIcon={<ArrowBackIcon />}>
          Back to catalog
        </Button>
      </Stack>
    )
  }

  if (status === 'failed' || !product) {
    return (
      <Stack spacing={2} sx={{ py: 4, alignItems: 'flex-start' }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => setReloadKey((key) => key + 1)}>
              Retry
            </Button>
          }
        >
          {error ?? 'Unable to load this product.'}
        </Alert>
        <Button component={RouterLink} to={from} startIcon={<ArrowBackIcon />}>
          Back to catalog
        </Button>
      </Stack>
    )
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Button component={RouterLink} to={from} startIcon={<ArrowBackIcon />}>
          Back to catalog
        </Button>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: { xs: 3, md: 5 },
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          alignItems: 'start',
        }}
      >
        <Paper variant="outlined" sx={{ overflow: 'hidden', borderRadius: 2 }}>
          <ProductImage src={product.imageUrl} alt={product.name} loading="eager" />
        </Paper>

        <Stack spacing={2}>
          <Typography variant="overline" color="text.secondary">
            {product.category.name}
          </Typography>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            {product.name}
          </Typography>
          <Typography variant="h5" component="p" color="primary.main" sx={{ fontWeight: 700 }}>
            {formatPrice(product.price)}
          </Typography>
          {product.stock > 0 ? (
            <Chip
              label={`In stock · ${product.stock} available`}
              color="success"
              variant="outlined"
              sx={{ alignSelf: 'flex-start' }}
            />
          ) : (
            <Chip label="Out of stock" color="error" variant="outlined" sx={{ alignSelf: 'flex-start' }} />
          )}
          <Divider />
          <Typography variant="body1" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
            {product.description}
          </Typography>
        </Stack>
      </Box>
    </Stack>
  )
}
