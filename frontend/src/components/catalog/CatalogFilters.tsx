import { useState } from 'react'
import {
  Button,
  Checkbox,
  Divider,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Paper,
  Slider,
  Stack,
  Typography,
} from '@mui/material'
import type { Category } from '../../api/catalog'

const PRICE_MIN = 0
const PRICE_MAX = 200
const PRICE_STEP = 1

interface CatalogFiltersProps {
  categories: Category[]
  selectedCategories: string[]
  minPrice?: number
  maxPrice?: number
  hasActiveFilters: boolean
  onCategoryToggle: (slug: string) => void
  onPriceRangeChange: (minPrice: number | undefined, maxPrice: number | undefined) => void
  onClear: () => void
}

function clampSliderValue(value: number | undefined, fallback: number): number {
  const candidate = value !== undefined && Number.isFinite(value) ? value : fallback
  return Math.min(PRICE_MAX, Math.max(PRICE_MIN, Math.round(candidate)))
}

function toSliderValue(minPrice?: number, maxPrice?: number): [number, number] {
  const min = clampSliderValue(minPrice, PRICE_MIN)
  const max = clampSliderValue(maxPrice, PRICE_MAX)
  return min <= max ? [min, max] : [max, min]
}

export default function CatalogFilters({
  categories,
  selectedCategories,
  minPrice,
  maxPrice,
  hasActiveFilters,
  onCategoryToggle,
  onPriceRangeChange,
  onClear,
}: CatalogFiltersProps) {
  const rangeKey = `${minPrice ?? ''}:${maxPrice ?? ''}`
  const [draftRange, setDraftRange] = useState<{ key: string; value: [number, number] } | null>(null)
  const priceRange =
    draftRange && draftRange.key === rangeKey
      ? draftRange.value
      : toSliderValue(minPrice, maxPrice)

  return (
    <Paper variant="outlined" component="aside" aria-label="Product filters" sx={{ p: 2.5 }}>
      <Stack spacing={2.5}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
          Filters
        </Typography>

        <FormControl component="fieldset" variant="standard">
          <FormLabel
            component="legend"
            sx={{ typography: 'subtitle2', color: 'text.primary', fontWeight: 700, mb: 0.5 }}
          >
            Category
          </FormLabel>
          <FormGroup>
            {categories.map((item) => (
              <FormControlLabel
                key={item.id}
                control={
                  <Checkbox
                    size="small"
                    checked={selectedCategories.includes(item.slug)}
                    onChange={() => onCategoryToggle(item.slug)}
                  />
                }
                label={item.name}
              />
            ))}
          </FormGroup>
        </FormControl>

        <Divider />

        <Stack spacing={1}>
          <Typography variant="subtitle2" component="h3" sx={{ fontWeight: 700 }}>
            Price range
          </Typography>
          <Typography variant="body2" color="text.secondary">
            ${priceRange[0]} – ${priceRange[1]}
          </Typography>
          <Slider
            value={priceRange}
            onChange={(_event, value) => setDraftRange({ key: rangeKey, value: value as [number, number] })}
            onChangeCommitted={(_event, value) => {
              const [nextMin, nextMax] = value as [number, number]
              onPriceRangeChange(
                nextMin <= PRICE_MIN ? undefined : nextMin,
                nextMax >= PRICE_MAX ? undefined : nextMax,
              )
            }}
            min={PRICE_MIN}
            max={PRICE_MAX}
            step={PRICE_STEP}
            disableSwap
            valueLabelDisplay="auto"
            valueLabelFormat={(value) => `$${value}`}
            getAriaLabel={(index) => (index === 0 ? 'Minimum price' : 'Maximum price')}
            sx={{ mt: 0.5 }}
          />
        </Stack>

        <Divider />

        <Button variant="contained" onClick={onClear} disabled={!hasActiveFilters}>
          Clear filters
        </Button>
      </Stack>
    </Paper>
  )
}
