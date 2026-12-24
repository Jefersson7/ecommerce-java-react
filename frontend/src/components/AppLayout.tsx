import { useState } from 'react'
import { Link as RouterLink, Outlet } from 'react-router-dom'
import {
  AppBar,
  Box,
  Container,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import HeaderSearch from './HeaderSearch'

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="static">
        <Toolbar
          sx={{
            flexWrap: 'wrap',
            rowGap: 1.5,
            columnGap: 2,
            py: { xs: 1.5, sm: 0 },
          }}
        >
          <IconButton
            size="large"
            edge="start"
            color="inherit"
            aria-label="Open navigation menu"
            sx={{ ml: -1 }}
            onClick={() => setDrawerOpen(true)}
          >
            <MenuIcon />
          </IconButton>
          <Typography
            variant="h6"
            component={RouterLink}
            to="/"
            sx={{ color: 'inherit', textDecoration: 'none', whiteSpace: 'nowrap' }}
          >
            E-Commerce
          </Typography>
          <Box
            sx={{
              flexGrow: 1,
              order: { xs: 3, sm: 1 },
              width: { xs: '100%', sm: 'auto' },
              minWidth: 0,
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            <HeaderSearch />
          </Box>
        </Toolbar>
      </AppBar>

      <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 240 }} role="presentation" onClick={() => setDrawerOpen(false)}>
          <List>
            <ListItemButton component={RouterLink} to="/">
              <ListItemText primary="Catalog" />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>

      <Container component="main" maxWidth="lg" sx={{ flexGrow: 1, py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  )
}
