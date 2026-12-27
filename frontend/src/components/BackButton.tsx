import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Button } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'

interface BackButtonProps {
  to: string
  children: ReactNode
}

export default function BackButton({ to, children }: BackButtonProps) {
  return (
    <Button component={RouterLink} to={to} startIcon={<ArrowBackIcon />}>
      {children}
    </Button>
  )
}
