import { useEffect, useState } from 'react'
import { Alert, Box, Chip, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { fetchHealth, type HealthResponse } from '../api/health'

type LoadState = 'loading' | 'ready' | 'error'

export default function HomePage() {
  const [state, setState] = useState<LoadState>('loading')
  const [health, setHealth] = useState<HealthResponse | null>(null)

  useEffect(() => {
    let active = true

    fetchHealth()
      .then((data) => {
        if (active) {
          setHealth(data)
          setState('ready')
        }
      })
      .catch(() => {
        if (active) {
          setState('error')
        }
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        Catalog
      </Typography>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
        >
          <Box>
            <Typography variant="subtitle1">API status</Typography>
            <Typography variant="body2" color="text.secondary">
              Live health check of the backend and database.
            </Typography>
          </Box>

          {state === 'loading' && <CircularProgress size={24} aria-label="Checking API health" />}
          {state === 'ready' && health && (
            <Chip
              label={`API: ${health.status}`}
              color={health.status === 'UP' ? 'success' : 'error'}
            />
          )}
          {state === 'error' && <Alert severity="error">Unable to reach the API</Alert>}
        </Stack>
      </Paper>

      <Typography color="text.secondary">Product catalog coming soon.</Typography>
    </Stack>
  )
}
