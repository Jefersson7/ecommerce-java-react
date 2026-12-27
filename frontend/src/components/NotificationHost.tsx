import { Alert, Button, Snackbar } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { dismissNotification } from '../features/notifications/notificationsSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'

const AUTO_HIDE_DURATION_MS = 5000

export default function NotificationHost() {
  const dispatch = useAppDispatch()
  const { message, severity, id, action } = useAppSelector((state) => state.notifications)

  return (
    <Snackbar
      key={id}
      open={Boolean(message)}
      autoHideDuration={AUTO_HIDE_DURATION_MS}
      onClose={(_event, reason) => {
        if (reason === 'clickaway') {
          return
        }
        dispatch(dismissNotification())
      }}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      sx={{
        top: {
          xs: 'calc(var(--app-bar-height, 64px) + 8px) !important',
          sm: 'calc(var(--app-bar-height, 64px) + 12px) !important',
        },
        right: { xs: '8px !important', sm: '16px !important' },
      }}
    >
      <Alert
        severity={severity}
        variant="filled"
        onClose={() => dispatch(dismissNotification())}
        action={
          action ? (
            <Button
              color="inherit"
              size="small"
              component={RouterLink}
              to={action.to}
              onClick={() => dispatch(dismissNotification())}
              sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
            >
              {action.label}
            </Button>
          ) : undefined
        }
        sx={{ width: '100%', minWidth: { sm: 320 }, maxWidth: { xs: '90vw', sm: 480 }, boxShadow: 6 }}
      >
        {message}
      </Alert>
    </Snackbar>
  )
}
