import { useEffect, useState, type FormEvent } from 'react'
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
import type { Role } from '../api/auth'
import { getErrorMessage } from '../api/errors'
import {
  activateUser,
  createUser,
  deactivateUser,
  fetchUsers,
  updateUser,
  type CreateUserInput,
  type UpdateUserInput,
  type UserPage,
  type UserSummary,
} from '../api/users'
import { useAppSelector } from '../store/hooks'
import { formatDateTime } from '../utils/format'

const PAGE_SIZE = 10

type LoadStatus = 'loading' | 'succeeded' | 'failed'
type RoleFilter = Role | 'ALL'
type ActiveFilter = 'all' | 'active' | 'inactive'

interface UserAction {
  user: UserSummary
  kind: 'activate' | 'deactivate'
}

interface CreateUserForm {
  name: string
  email: string
  password: string
  role: Role
}

type CreateUserErrors = Partial<Record<'name' | 'email' | 'password', string>>

const EMPTY_CREATE_FORM: CreateUserForm = {
  name: '',
  email: '',
  password: '',
  role: 'CUSTOMER',
}

function validateUserForm(
  form: CreateUserForm,
  requirePassword: boolean,
): { errors: CreateUserErrors; base?: UpdateUserInput } {
  const errors: CreateUserErrors = {}
  const name = form.name.trim()
  const email = form.email.trim()
  if (!name) {
    errors.name = 'Name is required.'
  } else if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }
  if (!email) {
    errors.email = 'Email is required.'
  } else if (!/^\S+@\S+\.\S+$/.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  if (requirePassword) {
    if (!form.password) {
      errors.password = 'Password is required.'
    } else if (form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.'
    }
  }
  if (Object.keys(errors).length > 0) {
    return { errors }
  }
  return { errors, base: { name, email, role: form.role } }
}

function UsersSkeleton() {
  return (
    <Stack spacing={2} aria-busy="true" aria-label="Loading users">
      {Array.from({ length: 3 }).map((_, index) => (
        <Paper key={index} variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
            <Box sx={{ flexGrow: 1 }}>
              <Skeleton variant="text" width="35%" />
              <Skeleton variant="text" width="55%" />
            </Box>
            <Skeleton variant="rounded" width={100} height={36} />
          </Stack>
        </Paper>
      ))}
    </Stack>
  )
}

export default function AdminUsersPage() {
  const currentUserId = useAppSelector((state) => state.auth.user?.id)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<RoleFilter>('ALL')
  const [active, setActive] = useState<ActiveFilter>('all')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<UserPage | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [confirmAction, setConfirmAction] = useState<UserAction | null>(null)
  const [acting, setActing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null)
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null)
  const [userForm, setUserForm] = useState<CreateUserForm>(EMPTY_CREATE_FORM)
  const [formErrors, setFormErrors] = useState<CreateUserErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let activeRequest = true

    fetchUsers({
      search: search || undefined,
      role: role === 'ALL' ? undefined : role,
      active: active === 'all' ? undefined : active === 'active',
      page,
      size: PAGE_SIZE,
    })
      .then((pageData) => {
        if (activeRequest) {
          setData(pageData)
          setStatus('succeeded')
        }
      })
      .catch((err: unknown) => {
        if (activeRequest) {
          setError(getErrorMessage(err, 'Unable to load users.'))
          setStatus('failed')
        }
      })

    return () => {
      activeRequest = false
    }
  }, [search, role, active, page, reloadKey])

  const hasActiveFilters = search !== '' || role !== 'ALL' || active !== 'all'

  const startLoading = () => {
    setStatus('loading')
    setError(null)
  }

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    const nextSearch = searchText.trim()
    if (nextSearch !== search || page !== 0) {
      startLoading()
    }
    setSearch(nextSearch)
    setPage(0)
  }

  const clearFilters = () => {
    if (hasActiveFilters || page !== 0) {
      startLoading()
    }
    setSearchText('')
    setSearch('')
    setRole('ALL')
    setActive('all')
    setPage(0)
  }

  const openCreate = () => {
    setEditingUser(null)
    setUserForm(EMPTY_CREATE_FORM)
    setFormErrors({})
    setFormError(null)
    setActionError(null)
    setFormMode('create')
  }

  const openEdit = (user: UserSummary) => {
    setEditingUser(user)
    setUserForm({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
    })
    setFormErrors({})
    setFormError(null)
    setActionError(null)
    setFormMode('edit')
  }

  const closeForm = () => {
    if (!saving) {
      setFormMode(null)
    }
  }

  const handleSubmitUser = async (event: FormEvent) => {
    event.preventDefault()
    const isCreate = formMode === 'create'
    const { errors, base } = validateUserForm(userForm, isCreate)
    setFormErrors(errors)
    if (!base) {
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      if (isCreate) {
        await createUser({ ...base, password: userForm.password } as CreateUserInput)
        setSuccessMessage('User created')
      } else if (editingUser) {
        await updateUser(editingUser.id, base)
        setSuccessMessage('User updated')
      }
      setFormMode(null)
      setReloadKey((key) => key + 1)
    } catch (err: unknown) {
      setFormError(
        getErrorMessage(err, isCreate ? 'Unable to create the user.' : 'Unable to update the user.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmAction) {
      return
    }
    const { user, kind } = confirmAction
    setActing(true)
    setActionError(null)
    try {
      const updated = kind === 'deactivate' ? await deactivateUser(user.id) : await activateUser(user.id)
      setConfirmAction(null)
      setData((current) => {
        if (!current) {
          return current
        }
        return {
          ...current,
          content: current.content.map((item) => (item.id === updated.id ? updated : item)),
        }
      })
      setSuccessMessage(kind === 'deactivate' ? 'User deactivated' : 'User activated')
      setReloadKey((key) => key + 1)
    } catch (err: unknown) {
      setConfirmAction(null)
      setActionError(
        getErrorMessage(
          err,
          kind === 'deactivate' ? 'Unable to deactivate the user.' : 'Unable to activate the user.',
        ),
      )
    } finally {
      setActing(false)
    }
  }

  const users = data?.content ?? []
  const totalElements = data?.totalElements ?? 0
  const totalPages = data?.totalPages ?? 0

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            Users
          </Typography>
        </Box>
        <Button variant="contained" onClick={openCreate}>
          New user
        </Button>
      </Stack>

      <Box
        component="form"
        onSubmit={handleSearch}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}
      >
        <TextField
          label="Search users"
          size="small"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          sx={{ minWidth: 240 }}
        />
        <TextField
          select
          label="Role"
          size="small"
          value={role}
          onChange={(event) => {
            const nextRole = event.target.value as RoleFilter
            if (nextRole !== role || page !== 0) {
              startLoading()
            }
            setRole(nextRole)
            setPage(0)
          }}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="ALL">All roles</MenuItem>
          <MenuItem value="CUSTOMER">Customer</MenuItem>
          <MenuItem value="ADMIN">Admin</MenuItem>
        </TextField>
        <TextField
          select
          label="Account status"
          size="small"
          value={active}
          onChange={(event) => {
            const nextActive = event.target.value as ActiveFilter
            if (nextActive !== active || page !== 0) {
              startLoading()
            }
            setActive(nextActive)
            setPage(0)
          }}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="all">All statuses</MenuItem>
          <MenuItem value="active">Active</MenuItem>
          <MenuItem value="inactive">Inactive</MenuItem>
        </TextField>
        <Button type="submit" variant="contained">
          Search
        </Button>
        {hasActiveFilters && (
          <Button variant="contained" color="inherit" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </Box>

      {actionError && <Alert severity="error">{actionError}</Alert>}

      {status === 'failed' && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              variant="contained"
              onClick={() => {
                setStatus('loading')
                setError(null)
                setReloadKey((key) => key + 1)
              }}
            >
              Retry
            </Button>
          }
        >
          {error ?? 'Unable to load users.'}
        </Alert>
      )}

      {status === 'loading' && <UsersSkeleton />}

      {status === 'succeeded' && users.length === 0 && (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No users found
          </Typography>
          <Typography color="text.secondary" sx={{ mb: hasActiveFilters ? 2 : 0 }}>
            {hasActiveFilters ? 'Try adjusting your search or filters.' : 'No accounts yet.'}
          </Typography>
          {hasActiveFilters && (
            <Button variant="contained" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </Paper>
      )}

      {status === 'succeeded' && users.length > 0 && (
        <>
          <Typography variant="body2" color="text.secondary">
            {totalElements} {totalElements === 1 ? 'user' : 'users'}
          </Typography>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Users">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((user) => {
                  const isSelf = user.id === currentUserId
                  return (
                    <TableRow key={user.id} hover>
                      <TableCell>{user.name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Chip
                          label={user.role === 'ADMIN' ? 'Admin' : 'Customer'}
                          color={user.role === 'ADMIN' ? 'primary' : 'default'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={user.active ? 'Active' : 'Inactive'}
                          color={user.active ? 'success' : 'error'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>{formatDateTime(user.createdAt)}</TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={isSelf}
                            onClick={() => openEdit(user)}
                          >
                            Edit
                          </Button>
                          {user.active ? (
                            <Button
                              size="small"
                              variant="contained"
                              color="error"
                              disabled={isSelf}
                              onClick={() => setConfirmAction({ user, kind: 'deactivate' })}
                            >
                              Deactivate
                            </Button>
                          ) : (
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              onClick={() => setConfirmAction({ user, kind: 'activate' })}
                            >
                              Activate
                            </Button>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <Pagination
                color="primary"
                page={page + 1}
                count={totalPages}
                onChange={(_event, nextPage) => {
                  setStatus('loading')
                  setError(null)
                  setPage(nextPage - 1)
                }}
              />
            </Box>
          )}
        </>
      )}

      <Dialog open={formMode !== null} onClose={closeForm} fullWidth maxWidth="sm">
        <DialogTitle>{formMode === 'edit' ? 'Edit user' : 'New user'}</DialogTitle>
        <Box component="form" onSubmit={handleSubmitUser} noValidate>
          <DialogContent>
            <Stack spacing={2}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField
                label="Name"
                value={userForm.name}
                onChange={(event) => setUserForm({ ...userForm, name: event.target.value })}
                error={Boolean(formErrors.name)}
                helperText={formErrors.name}
              />
              <TextField
                label="Email"
                type="email"
                value={userForm.email}
                onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}
                error={Boolean(formErrors.email)}
                helperText={formErrors.email}
              />
              {formMode === 'create' && (
                <TextField
                  label="Password"
                  type="password"
                  value={userForm.password}
                  onChange={(event) => setUserForm({ ...userForm, password: event.target.value })}
                  error={Boolean(formErrors.password)}
                  helperText={formErrors.password}
                />
              )}
              <TextField
                select
                label="Role"
                value={userForm.role}
                onChange={(event) => setUserForm({ ...userForm, role: event.target.value as Role })}
              >
                <MenuItem value="CUSTOMER">Customer</MenuItem>
                <MenuItem value="ADMIN">Admin</MenuItem>
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button variant="contained" color="inherit" onClick={closeForm} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? (
                <CircularProgress size={20} color="inherit" aria-label="Saving user" />
              ) : formMode === 'edit' ? (
                'Save changes'
              ) : (
                'Create user'
              )}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={confirmAction !== null} onClose={() => !acting && setConfirmAction(null)}>
        <DialogTitle>{confirmAction?.kind === 'deactivate' ? 'Deactivate user?' : 'Activate user?'}</DialogTitle>
        <DialogContent>
          <Typography>
            {confirmAction?.kind === 'deactivate'
              ? `${confirmAction.user.name} (${confirmAction.user.email}) will no longer be able to sign in.`
              : confirmAction
                ? `${confirmAction.user.name} (${confirmAction.user.email}) will be able to sign in again.`
                : ''}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            variant="contained"
            color="inherit"
            onClick={() => setConfirmAction(null)}
            disabled={acting}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color={confirmAction?.kind === 'deactivate' ? 'error' : 'success'}
            onClick={handleConfirmAction}
            disabled={acting}
          >
            {acting ? (
              <CircularProgress
                size={20}
                color="inherit"
                aria-label={confirmAction?.kind === 'deactivate' ? 'Deactivating user' : 'Activating user'}
              />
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
