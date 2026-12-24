import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { InputAdornment, TextField } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'

export default function HeaderSearch() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isCatalog = location.pathname === '/'
  const urlName = isCatalog ? (searchParams.get('name') ?? '') : ''

  const [value, setValue] = useState(urlName)
  const committedName = useRef(urlName)

  useEffect(() => {
    if (!isCatalog) {
      return
    }
    const current = searchParams.get('name') ?? ''
    if (current !== committedName.current) {
      committedName.current = current
      setValue(current)
    }
  }, [isCatalog, searchParams])

  useEffect(() => {
    const trimmed = value.trim()
    if (trimmed === committedName.current) {
      return
    }
    if (!isCatalog && trimmed === '') {
      return
    }
    const timer = setTimeout(() => {
      const next = new URLSearchParams(isCatalog ? searchParams : undefined)
      next.delete('page')
      if (trimmed) {
        next.set('name', trimmed)
      } else {
        next.delete('name')
      }
      committedName.current = trimmed
      const search = next.toString()
      navigate({ pathname: '/', search: search ? `?${search}` : '' }, { replace: true })
    }, 350)
    return () => clearTimeout(timer)
  }, [value, isCatalog, searchParams, navigate])

  return (
    <TextField
      size="small"
      placeholder="Search products"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      sx={{
        width: '100%',
        maxWidth: 560,
        '& .MuiOutlinedInput-root': {
          bgcolor: 'background.paper',
          borderRadius: 1,
          '& fieldset': { borderColor: 'transparent' },
          '&:hover fieldset': { borderColor: 'transparent' },
          '&.Mui-focused fieldset': { borderColor: 'primary.light' },
        },
      }}
      slotProps={{
        htmlInput: { 'aria-label': 'Search' },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" color="action" />
            </InputAdornment>
          ),
        },
      }}
    />
  )
}
