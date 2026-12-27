import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined'
import LoginIcon from '@mui/icons-material/Login'
import LogoutIcon from '@mui/icons-material/Logout'
import MenuIcon from '@mui/icons-material/Menu'
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined'
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined'
import HeaderSearch from './HeaderSearch'
import NotificationHost from './NotificationHost'
import { logout } from '../features/auth/authSlice'
import { selectCartCount } from '../features/cart/cartSlice'
import { useAppDispatch, useAppSelector } from '../store/hooks'

const DRAWER_BACKGROUND = '#0f172a'
const DRAWER_TEXT_MUTED = 'rgba(255,255,255,0.56)'
const DRAWER_DIVIDER = 'rgba(255,255,255,0.12)'

const navItemSx = {
  mx: 1.5,
  mb: 0.5,
  borderRadius: 2,
  color: 'rgba(255,255,255,0.78)',
  '& .MuiListItemIcon-root': {
    minWidth: 36,
    color: 'rgba(255,255,255,0.6)',
  },
  '&:hover': {
    bgcolor: 'rgba(255,255,255,0.08)',
    color: 'common.white',
    '& .MuiListItemIcon-root': { color: 'common.white' },
  },
  '&.Mui-selected': {
    bgcolor: 'primary.main',
    color: 'common.white',
    '& .MuiListItemIcon-root': { color: 'common.white' },
    '&:hover': { bgcolor: 'primary.main' },
  },
} as const

function getUserInitials(name: string): string {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
  return initials || '?'
}

function getViewTitle(pathname: string): string {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/') {
    return 'Catalog'
  }
  if (/^\/products\/[^/]+$/.test(path)) {
    return 'Product details'
  }
  if (path === '/cart') {
    return 'Shopping cart'
  }
  if (path === '/login') {
    return 'Sign in'
  }
  if (path === '/register') {
    return 'Create account'
  }
  if (path === '/orders') {
    return 'My orders'
  }
  if (/^\/orders\/[^/]+$/.test(path)) {
    return 'Order details'
  }
  if (path === '/admin' || path === '/admin/products') {
    return 'Products'
  }
  if (path === '/admin/orders') {
    return 'Orders'
  }
  if (/^\/admin\/orders\/[^/]+$/.test(path)) {
    return 'Order details'
  }
  if (path === '/admin/users') {
    return 'Users'
  }
  return 'Page not found'
}

function DrawerNavItem({
  to,
  label,
  icon,
  selected,
}: {
  to: string
  label: string
  icon: ReactNode
  selected: boolean
}) {
  return (
    <ListItemButton component={RouterLink} to={to} selected={selected} sx={navItemSx}>
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText
        primary={label}
        slotProps={{ primary: { sx: { fontSize: '0.95rem', fontWeight: selected ? 600 : 500 } } }}
      />
    </ListItemButton>
  )
}

export default function AppLayout() {
  const appBarRef = useRef<HTMLElement>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [accountMenuAnchor, setAccountMenuAnchor] = useState<HTMLElement | null>(null)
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
  const isCustomer = status === 'authenticated' && user?.role === 'CUSTOMER'
  const cartLabel = cartCount > 0 ? `My Cart (${cartCount})` : 'My Cart'
  const viewTitle = getViewTitle(location.pathname)
  const isRouteActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname === to || location.pathname.startsWith(`${to}/`)

  useEffect(() => {
    const appBar = appBarRef.current
    if (!appBar) {
      return
    }
    const updateHeight = () => {
      document.documentElement.style.setProperty(
        '--app-bar-height',
        `${Math.round(appBar.getBoundingClientRect().height)}px`,
      )
    }
    updateHeight()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeight) : null
    observer?.observe(appBar)
    window.addEventListener('resize', updateHeight)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateHeight)
      document.documentElement.style.removeProperty('--app-bar-height')
    }
  }, [])

  const handleLogout = async () => {
    setAccountMenuAnchor(null)
    await dispatch(logout())
    navigate('/login', { replace: true })
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar ref={appBarRef} position="static">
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
            component="h1"
            noWrap
            sx={{ fontWeight: 700, letterSpacing: 0.2, maxWidth: { xs: 170, sm: 280, md: 400 } }}
          >
            {viewTitle}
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
            {!isAuthPage && (
              <IconButton color="inherit" component={RouterLink} to="/cart" aria-label="Cart">
                <Badge badgeContent={cartCount} color="warning">
                  <ShoppingCartOutlinedIcon />
                </Badge>
              </IconButton>
            )}
            {status === 'authenticated' && user ? (
              <>
                <Tooltip title="Account menu">
                  <IconButton
                    aria-label="Account menu"
                    aria-controls={accountMenuAnchor ? 'account-menu' : undefined}
                    aria-haspopup="true"
                    aria-expanded={accountMenuAnchor ? 'true' : undefined}
                    onClick={(event) => setAccountMenuAnchor(event.currentTarget)}
                    sx={{ p: 0.5, ml: 0.5 }}
                  >
                    <Avatar
                      sx={{
                        width: 32,
                        height: 32,
                        bgcolor: 'secondary.main',
                        color: 'common.white',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    >
                      {getUserInitials(user.name)}
                    </Avatar>
                  </IconButton>
                </Tooltip>
                <Menu
                  id="account-menu"
                  anchorEl={accountMenuAnchor}
                  open={Boolean(accountMenuAnchor)}
                  onClose={() => setAccountMenuAnchor(null)}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                  transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                  slotProps={{ paper: { sx: { mt: 1.5, minWidth: 260, borderRadius: 2 } } }}
                >
                  <Box sx={{ px: 2, py: 1.5, display: 'flex', gap: 1.5, alignItems: 'center' }}>
                    <Avatar
                      sx={{
                        width: 40,
                        height: 40,
                        bgcolor: 'secondary.main',
                        color: 'common.white',
                        fontWeight: 700,
                      }}
                    >
                      {getUserInitials(user.name)}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                        {user.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {user.email}
                      </Typography>
                      <Chip
                        label={user.role === 'ADMIN' ? 'Admin' : 'Customer'}
                        color={user.role === 'ADMIN' ? 'primary' : 'default'}
                        size="small"
                        sx={{ mt: 0.5, height: 20, fontSize: '0.7rem' }}
                      />
                    </Box>
                  </Box>
                  <Divider />
                  {isCustomer && (
                    <MenuItem
                      component={RouterLink}
                      to="/orders"
                      onClick={() => setAccountMenuAnchor(null)}
                    >
                      <ListItemIcon>
                        <ReceiptLongOutlinedIcon fontSize="small" />
                      </ListItemIcon>
                      <ListItemText primary="My orders" />
                    </MenuItem>
                  )}
                  {isAdmin && (
                    <MenuItem
                      component={RouterLink}
                      to="/admin/orders"
                      onClick={() => setAccountMenuAnchor(null)}
                    >
                      <ListItemIcon>
                        <ReceiptLongOutlinedIcon fontSize="small" />
                      </ListItemIcon>
                      <ListItemText primary="Orders" />
                    </MenuItem>
                  )}
                  <MenuItem onClick={handleLogout}>
                    <ListItemIcon>
                      <LogoutIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText primary="Logout" />
                  </MenuItem>
                </Menu>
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
        <Box
          role="presentation"
          onClick={() => setDrawerOpen(false)}
          sx={{
            width: 280,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: DRAWER_BACKGROUND,
            color: 'common.white',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 2,
              pt: 2,
              pb: 1.5,
              borderBottom: `1px solid ${DRAWER_DIVIDER}`,
            }}
          >
            {status === 'authenticated' && user ? (
              <>
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    flexShrink: 0,
                    bgcolor: 'secondary.main',
                    color: 'common.white',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  {getUserInitials(user.name)}
                </Avatar>
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography
                    variant="subtitle2"
                    noWrap
                    sx={{ color: 'common.white', fontWeight: 600 }}
                  >
                    Hello, {user.name}
                  </Typography>
                  <Chip
                    label={user.role === 'ADMIN' ? 'Admin' : 'Customer'}
                    size="small"
                    sx={{
                      mt: 0.25,
                      height: 20,
                      fontSize: '0.68rem',
                      bgcolor: user.role === 'ADMIN' ? 'primary.main' : 'rgba(255,255,255,0.14)',
                      color: 'common.white',
                    }}
                  />
                </Box>
              </>
            ) : (
              <Typography
                variant="subtitle1"
                sx={{ color: 'common.white', fontWeight: 600, flexGrow: 1 }}
              >
                Menu
              </Typography>
            )}
            <IconButton
              aria-label="Close navigation menu"
              size="small"
              onClick={() => setDrawerOpen(false)}
              sx={{ color: DRAWER_TEXT_MUTED, flexShrink: 0, ml: status === 'authenticated' && user ? 0 : 'auto' }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>

          <Box component="nav" aria-label="Sidebar navigation" sx={{ flexGrow: 1, overflowY: 'auto', py: 1 }}>
            <List disablePadding>
              <Typography
                variant="overline"
                component="div"
                sx={{ px: 3, pt: 1.5, pb: 0.5, color: DRAWER_TEXT_MUTED, letterSpacing: 1.2 }}
              >
                Shop
              </Typography>
              <DrawerNavItem
                to="/"
                label="Catalog"
                icon={<StorefrontOutlinedIcon fontSize="small" />}
                selected={isRouteActive('/')}
              />
              <DrawerNavItem
                to="/cart"
                label={cartLabel}
                icon={<ShoppingCartOutlinedIcon fontSize="small" />}
                selected={isRouteActive('/cart')}
              />

              {isAdmin ? (
                <>
                  <Typography
                    variant="overline"
                    component="div"
                    sx={{ px: 3, pt: 2, pb: 0.5, color: DRAWER_TEXT_MUTED, letterSpacing: 1.2 }}
                  >
                    Management
                  </Typography>
                  <DrawerNavItem
                    to="/admin/products"
                    label="Products"
                    icon={<Inventory2OutlinedIcon fontSize="small" />}
                    selected={isRouteActive('/admin/products')}
                  />
                  <DrawerNavItem
                    to="/admin/orders"
                    label="Orders"
                    icon={<ReceiptLongOutlinedIcon fontSize="small" />}
                    selected={isRouteActive('/admin/orders')}
                  />
                  <DrawerNavItem
                    to="/admin/users"
                    label="Users"
                    icon={<PeopleAltOutlinedIcon fontSize="small" />}
                    selected={isRouteActive('/admin/users')}
                  />
                </>
              ) : (
                <>
                  <Typography
                    variant="overline"
                    component="div"
                    sx={{ px: 3, pt: 2, pb: 0.5, color: DRAWER_TEXT_MUTED, letterSpacing: 1.2 }}
                  >
                    Account
                  </Typography>
                  {isCustomer && (
                    <DrawerNavItem
                      to="/orders"
                      label="My orders"
                      icon={<ReceiptLongOutlinedIcon fontSize="small" />}
                      selected={isRouteActive('/orders')}
                    />
                  )}
                  {status === 'guest' && (
                    <>
                      <DrawerNavItem
                        to="/login"
                        label="Login"
                        icon={<LoginIcon fontSize="small" />}
                        selected={location.pathname === '/login'}
                      />
                      <DrawerNavItem
                        to="/register"
                        label="Register"
                        icon={<PersonAddOutlinedIcon fontSize="small" />}
                        selected={location.pathname === '/register'}
                      />
                    </>
                  )}
                </>
              )}
            </List>
          </Box>

          {status === 'authenticated' && (
            <Box sx={{ p: 2, flexShrink: 0 }}>
              <Divider sx={{ borderColor: DRAWER_DIVIDER, mb: 2 }} />
              <Button
                fullWidth
                variant="contained"
                color="error"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
              >
                Logout
              </Button>
            </Box>
          )}
        </Box>
      </Drawer>

      <NotificationHost />

      <Container component="main" maxWidth="lg" sx={{ flexGrow: 1, py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  )
}
