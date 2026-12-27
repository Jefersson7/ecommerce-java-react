import { Link as RouterLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { useAppSelector } from '../store/hooks'

export default function RequireAdmin() {
  const status = useAppSelector((state) => state.auth.status)
  const user = useAppSelector((state) => state.auth.user)
  const location = useLocation()

  if (status === 'checking') {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress aria-label="Checking session" />
      </Box>
    )
  }

  if (status !== 'authenticated' || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (user.role !== 'ADMIN') {
    return (
      <Stack spacing={2} sx={{ py: 4, alignItems: 'flex-start' }}>
        <Typography variant="h4" component="h2" sx={{ fontWeight: 700 }}>
          Not authorized
        </Typography>
        <Typography color="text.secondary">
          You need an administrator account to access this page.
        </Typography>
        <Button component={RouterLink} to="/" variant="contained">
          Back to catalog
        </Button>
      </Stack>
    )
  }

  return <Outlet />
}
