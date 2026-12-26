import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Pagination,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  activateProduct,
  createProduct,
  deactivateProduct,
  fetchCategories,
  fetchProduct,
  updateProduct,
  type Category,
  type Product,
  type ProductInput,
  type ProductStatusFilter,
  type ProductSummary,
} from '../api/catalog'
import { getErrorMessage } from '../api/errors'
import ProductImage from '../components/catalog/ProductImage'
import { loadProducts } from '../features/catalog/catalogSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { formatPrice } from '../utils/format'

const PAGE_SIZE = 10

interface ProductFormValues {
  name: string
  description: string
  price: string
  stock: string
  imageUrl: string
  categoryId: string
}

type FormErrors = Partial<Record<keyof ProductFormValues, string>>

interface ConfirmAction {
  product: ProductSummary
  kind: 'activate' | 'deactivate'
}

const EMPTY_FORM: ProductFormValues = {
  name: '',
  description: '',
  price: '',
  stock: '',
  imageUrl: '',
  categoryId: '',
}

function parsePage(value: string | null): number {
  if (value === null) {
    return 0
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0
}

function parseStatus(value: string | null): ProductStatusFilter {
  return value === 'active' || value === 'inactive' ? value : 'all'
}

function productToForm(product: Product): ProductFormValues {
  return {
    name: product.name,
    description: product.description,
    price: String(product.price),
    stock: String(product.stock),
    imageUrl: product.imageUrl ?? '',
    categoryId: String(product.category.id),
  }
}

function validateForm(form: ProductFormValues, categories: Category[]): { errors: FormErrors; input?: ProductInput } {
  const errors: FormErrors = {}
  const name = form.name.trim()
  const description = form.description.trim()
  const price = Number(form.price)
  const stock = Number(form.stock)
  const categoryId = Number(form.categoryId)

  if (!name) {
    errors.name = 'Name is required.'
  }
  if (!description) {
    errors.description = 'Description is required.'
  }
  if (!form.price.trim() || !Number.isFinite(price) || price <= 0) {
    errors.price = 'Price must be greater than 0.'
  }
  if (!form.stock.trim() || !Number.isInteger(stock) || stock < 0) {
    errors.stock = 'Stock must be a whole number 0 or greater.'
  }
  if (!form.categoryId || !categories.some((category) => category.id === categoryId)) {
    errors.categoryId = 'Category is required.'
  }

  if (Object.keys(errors).length > 0) {
    return { errors }
  }

  return {
    errors,
    input: {
      name,
      description,
      price,
      stock,
      imageUrl: form.imageUrl.trim() || null,
      categoryId,
    },
  }
}

export default function AdminProductsPage() {
  const dispatch = useAppDispatch()
  const { items, totalElements, totalPages, status, error } = useAppSelector((state) => state.catalog)
  const [searchParams, setSearchParams] = useSearchParams()
  const filterStatus = parseStatus(searchParams.get('status'))
  const page = parsePage(searchParams.get('page'))
  const name = searchParams.get('name') ?? ''

  const query = useMemo(
    () => ({
      name: name || undefined,
      status: filterStatus,
      page,
      size: PAGE_SIZE,
      sort: 'name,asc',
    }),
    [name, filterStatus, page],
  )

  const [searchText, setSearchText] = useState(name)
  const [categories, setCategories] = useState<Category[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [form, setForm] = useState<ProductFormValues>(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadingEditId, setLoadingEditId] = useState<number | null>(null)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [acting, setActing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    dispatch(loadProducts(query))
  }, [dispatch, query])

  useEffect(() => {
    let active = true
    fetchCategories()
      .then((data) => {
        if (active) {
          setCategories(data)
        }
      })
      .catch(() => {
        // Categories are loaded on demand by the product form; the list stays usable without them.
      })
    return () => {
      active = false
    }
  }, [])

  const updateParams = (updates: { name?: string; status?: ProductStatusFilter; page?: number }) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (updates.name !== undefined) {
          if (updates.name) {
            next.set('name', updates.name)
          } else {
            next.delete('name')
          }
          next.delete('page')
        }
        if (updates.status !== undefined) {
          if (updates.status === 'all') {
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

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    updateParams({ name: searchText.trim() })
  }

  const handleClearFilters = () => {
    setSearchText('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const openCreate = () => {
    setEditingProduct(null)
    setForm(EMPTY_FORM)
    setFormErrors({})
    setFormError(null)
    setActionError(null)
    setDialogOpen(true)
  }

  const openEdit = async (product: ProductSummary) => {
    setLoadingEditId(product.id)
    setActionError(null)
    try {
      const detail = await fetchProduct(product.id)
      setEditingProduct(detail)
      setForm(productToForm(detail))
      setFormErrors({})
      setFormError(null)
      setDialogOpen(true)
    } catch (err: unknown) {
      setActionError(getErrorMessage(err, 'Unable to load the product.'))
    } finally {
      setLoadingEditId(null)
    }
  }

  const closeDialog = () => {
    if (!saving) {
      setDialogOpen(false)
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const { errors, input } = validateForm(form, categories)
    setFormErrors(errors)
    if (!input) {
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, input)
        setSuccessMessage('Product updated')
      } else {
        await createProduct(input)
        setSuccessMessage('Product created')
      }
      setDialogOpen(false)
      dispatch(loadProducts(query))
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'Unable to save the product.'))
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmAction) {
      return
    }
    const { product, kind } = confirmAction
    setActing(true)
    setActionError(null)
    try {
      if (kind === 'deactivate') {
        await deactivateProduct(product.id)
        setSuccessMessage('Product deactivated')
      } else {
        await activateProduct(product.id)
        setSuccessMessage('Product activated')
      }
      setConfirmAction(null)
      dispatch(loadProducts(query))
    } catch (err: unknown) {
      setConfirmAction(null)
      setActionError(getErrorMessage(err, 'Unable to update the product.'))
    } finally {
      setActing(false)
    }
  }

  const isLoading = status === 'idle' || status === 'loading'
  const hasActiveFilters = name !== '' || filterStatus !== 'all'

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            Products
          </Typography>
        </Box>
        <Button variant="contained" onClick={openCreate}>
          New product
        </Button>
      </Stack>

      <Box
        component="form"
        onSubmit={handleSearch}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}
      >
        <TextField
          label="Search products"
          size="small"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          sx={{ minWidth: 240 }}
        />
        <TextField
          select
          label="Status"
          size="small"
          value={filterStatus}
          onChange={(event) => updateParams({ status: event.target.value as ProductStatusFilter })}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="all">All statuses</MenuItem>
          <MenuItem value="active">Active</MenuItem>
          <MenuItem value="inactive">Inactive</MenuItem>
        </TextField>
        <Button type="submit" variant="contained">
          Search
        </Button>
        {hasActiveFilters && (
          <Button variant="contained" color="inherit" onClick={handleClearFilters}>
            Clear filters
          </Button>
        )}
      </Box>

      {actionError && <Alert severity="error">{actionError}</Alert>}

      {status === 'failed' && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" variant="contained" onClick={() => dispatch(loadProducts(query))}>
              Retry
            </Button>
          }
        >
          {error ?? 'Unable to load products.'}
        </Alert>
      )}

      {isLoading && (
        <Stack spacing={2} aria-busy="true" aria-label="Loading products">
          {Array.from({ length: 3 }).map((_, index) => (
            <Paper key={index} variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Skeleton variant="rounded" width={64} height={48} />
                <Skeleton variant="text" width="30%" />
                <Skeleton variant="text" width="15%" />
                <Skeleton variant="rounded" width={80} height={32} />
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {status === 'succeeded' && items.length === 0 && (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No products found
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Try adjusting your search or status filter.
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
          <Typography variant="body2" color="text.secondary">
            {totalElements} {totalElements === 1 ? 'product' : 'products'}
          </Typography>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Products">
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell align="right">Price</TableCell>
                  <TableCell align="right">Stock</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((product) => (
                  <TableRow key={product.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                        <Box sx={{ width: 56, flexShrink: 0, borderRadius: 1, overflow: 'hidden' }}>
                          <ProductImage src={product.imageUrl} alt={product.name} />
                        </Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          {product.name}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>{product.category.name}</TableCell>
                    <TableCell align="right">{formatPrice(product.price)}</TableCell>
                    <TableCell align="right">{product.stock}</TableCell>
                    <TableCell>
                      <Chip
                        label={product.active ? 'Active' : 'Inactive'}
                        color={product.active ? 'success' : 'error'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => openEdit(product)}
                          disabled={loadingEditId === product.id}
                        >
                          {loadingEditId === product.id ? (
                            <CircularProgress size={18} color="inherit" aria-label="Loading product" />
                          ) : (
                            'Edit'
                          )}
                        </Button>
                        {product.active ? (
                          <Button
                            size="small"
                            variant="contained"
                            color="error"
                            onClick={() => setConfirmAction({ product, kind: 'deactivate' })}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            onClick={() => setConfirmAction({ product, kind: 'activate' })}
                          >
                            Activate
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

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

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="sm">
        <DialogTitle>{editingProduct ? 'Edit product' : 'New product'}</DialogTitle>
        <Box component="form" onSubmit={handleSubmit} noValidate>
          <DialogContent>
            <Stack spacing={2}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField
                label="Name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                error={Boolean(formErrors.name)}
                helperText={formErrors.name}
              />
              <TextField
                label="Description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                error={Boolean(formErrors.description)}
                helperText={formErrors.description}
                multiline
                minRows={3}
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Price"
                  type="number"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  error={Boolean(formErrors.price)}
                  helperText={formErrors.price}
                  fullWidth
                />
                <TextField
                  label="Stock"
                  type="number"
                  value={form.stock}
                  onChange={(event) => setForm({ ...form, stock: event.target.value })}
                  error={Boolean(formErrors.stock)}
                  helperText={formErrors.stock}
                  fullWidth
                />
              </Stack>
              <TextField
                label="Image URL"
                value={form.imageUrl}
                onChange={(event) => setForm({ ...form, imageUrl: event.target.value })}
              />
              <TextField
                select
                label="Category"
                value={form.categoryId}
                onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
                error={Boolean(formErrors.categoryId)}
                helperText={formErrors.categoryId}
              >
                {categories.map((category) => (
                  <MenuItem key={category.id} value={String(category.id)}>
                    {category.name}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button variant="contained" color="inherit" onClick={closeDialog} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? (
                <CircularProgress size={20} color="inherit" aria-label="Saving product" />
              ) : editingProduct ? (
                'Save changes'
              ) : (
                'Create product'
              )}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={confirmAction !== null} onClose={() => !acting && setConfirmAction(null)}>
        <DialogTitle>{confirmAction?.kind === 'deactivate' ? 'Deactivate product?' : 'Activate product?'}</DialogTitle>
        <DialogContent>
          <Typography>
            {confirmAction?.kind === 'deactivate'
              ? `"${confirmAction?.product.name}" will be hidden from the public catalog.`
              : `"${confirmAction?.product.name}" will be available in the public catalog again.`}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="contained" color="inherit" onClick={() => setConfirmAction(null)} disabled={acting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={confirmAction?.kind === 'deactivate' ? 'error' : 'success'}
            onClick={handleConfirmAction}
            disabled={acting}
          >
            {acting ? (
              <CircularProgress size={20} color="inherit" aria-label="Updating product" />
            ) : confirmAction?.kind === 'deactivate' ? (
              'Deactivate'
            ) : (
              'Activate'
            )}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={successMessage !== null}
        autoHideDuration={4000}
        onClose={() => setSuccessMessage(null)}
        message={successMessage}
      />
    </Stack>
  )
}
