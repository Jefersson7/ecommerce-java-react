import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1F4E79',
      dark: '#173A5C',
      light: '#4A7BA6',
    },
    secondary: { main: '#0F766E' },
    background: {
      default: '#F5F7FA',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#1A2330',
      secondary: '#5A6777',
    },
    divider: '#E3E8EF',
    success: { main: '#2E7D32' },
    warning: { main: '#ED6C02' },
    error: { main: '#D32F2F' },
    info: { main: '#0288D1' },
  },
})
