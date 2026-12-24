import { useState } from 'react'
import { Box } from '@mui/material'
import ImageNotSupportedOutlinedIcon from '@mui/icons-material/ImageNotSupportedOutlined'

interface ProductImageProps {
  src: string | null
  alt: string
  loading?: 'lazy' | 'eager'
  aspectRatio?: string
}

export default function ProductImage({
  src,
  alt,
  loading = 'lazy',
  aspectRatio = '4 / 3',
}: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return (
      <Box
        role="img"
        aria-label={`${alt} image unavailable`}
        sx={{
          width: '100%',
          aspectRatio,
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'grey.100',
          color: 'text.secondary',
        }}
      >
        <ImageNotSupportedOutlinedIcon fontSize="large" />
      </Box>
    )
  }

  return (
    <Box
      component="img"
      src={src}
      alt={alt}
      loading={loading}
      onError={() => setFailedSrc(src)}
      sx={{
        width: '100%',
        aspectRatio,
        objectFit: 'cover',
        display: 'block',
        bgcolor: 'grey.100',
      }}
    />
  )
}
