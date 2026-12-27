import { Alert, Snackbar } from '@mui/material'
import { dismissNotification } from '../features/notifications/notificationsSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'

const AUTO_HIDE_DURATION_MS = 5000

export default function NotificationHost() {
  const dispatch = useAppDispatch()
  const { message, severity, id } = useAppSelector((state) => state.notifications)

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
        sx={{ width: '100%', minWidth: { sm: 320 }, maxWidth: { xs: '90vw', sm: 480 }, boxShadow: 6 }}
      >
        {message}
      </Alert>
    </Snackbar>
  )
}
