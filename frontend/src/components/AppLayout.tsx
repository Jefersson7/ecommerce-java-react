import { useState } from 'react'
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Badge,
  Box,
  Button,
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
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import HeaderSearch from './HeaderSearch'
import { logout } from '../features/auth/authSlice'
import { selectCartCount } from '../features/cart/cartSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()

  const user = useAppSelector((state) => state.auth.user)
  const status = useAppSelector((state) => state.auth.status)
  const cartCount = useAppSelector(selectCartCount)
  const from = `${location.pathname}${location.search}`
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register'
  const isAdminPage = location.pathname.startsWith('/admin')
  const isAdmin = status === 'authenticated' && user?.role === 'ADMIN'
  const cartLabel = cartCount > 0 ? `My Cart (${cartCount})` : 'My Cart'

  const handleLogout = async () => {
    await dispatch(logout())
    navigate('/')
  }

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
          {!isAuthPage && !isAdminPage && (
            <Box
              sx={{
                flexGrow: 1,
                order: { xs: 3, sm: 0 },
                width: { xs: '100%', sm: 'auto' },
                minWidth: 0,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <HeaderSearch />
            </Box>
          )}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 'auto' }}>
            {!isAuthPage && (
              <IconButton color="inherit" component={RouterLink} to="/cart" aria-label="Cart">
                <Badge badgeContent={cartCount} color="warning">
                  <ShoppingCartOutlinedIcon />
                </Badge>
              </IconButton>
            )}
            {status === 'authenticated' && user ? (
              <>
                <Typography
                  variant="body2"
                  sx={{
                    display: { xs: 'none', sm: 'block' },
                    color: 'inherit',
                    maxWidth: 180,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user.name}
                </Typography>
                <Button color="inherit" size="small" onClick={handleLogout}>
                  Logout
                </Button>
              </>
            ) : status === 'guest' && !isAuthPage ? (
              <Button
                color="inherit"
                size="small"
                component={RouterLink}
                to="/login"
                state={{ from }}
              >
                Sign in
              </Button>
            ) : null}
          </Box>
        </Toolbar>
      </AppBar>

      <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 240 }} role="presentation" onClick={() => setDrawerOpen(false)}>
          <List>
            <ListItemButton component={RouterLink} to="/">
              <ListItemText primary="Catalog" />
            </ListItemButton>
            <ListItemButton component={RouterLink} to="/cart">
              <ListItemText primary={cartLabel} />
            </ListItemButton>
            {isAdmin ? (
              <>
                <ListItemButton component={RouterLink} to="/admin/products">
                  <ListItemText primary="Products" />
                </ListItemButton>
                <ListItemButton component={RouterLink} to="/admin/orders">
                  <ListItemText primary="Orders" />
                </ListItemButton>
                <ListItemButton component={RouterLink} to="/admin/users">
                  <ListItemText primary="Users" />
                </ListItemButton>
              </>
            ) : (
              <>
                {status === 'authenticated' && (
                  <ListItemButton component={RouterLink} to="/orders">
                    <ListItemText primary="My orders" />
                  </ListItemButton>
                )}
                {status === 'guest' && (
                  <>
                    <ListItemButton component={RouterLink} to="/login" state={{ from }}>
                      <ListItemText primary="Login" />
                    </ListItemButton>
                    <ListItemButton component={RouterLink} to="/register" state={{ from }}>
                      <ListItemText primary="Register" />
                    </ListItemButton>
                  </>
                )}
              </>
            )}
            {status === 'authenticated' && (
              <ListItemButton onClick={handleLogout}>
                <ListItemText primary="Logout" />
              </ListItemButton>
            )}
          </List>
        </Box>
      </Drawer>

      <Container component="main" maxWidth="lg" sx={{ flexGrow: 1, py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  )
}
