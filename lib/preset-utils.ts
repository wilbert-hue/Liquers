/**
 * Utility functions for Filter Presets
 * Handles dynamic calculation of top regions and segments
 */

import type { ComparisonData, DataRecord, FilterState } from './types'

function getRegionNames(data: ComparisonData): string[] {
  return data.dimensions.geographies.regions || []
}

function getCountryNames(data: ComparisonData): string[] {
  const countries = data.dimensions.geographies.countries || {}
  return Object.values(countries).flat()
}

/**
 * Sum market value per geography using level-2 segment records only (avoids double-counting).
 */
function getGeographyMarketTotals(
  records: DataRecord[],
  year: number,
  allowedGeographies: Set<string>
): Map<string, number> {
  const geographyTotals = new Map<string, number>()

  records.forEach((record: DataRecord) => {
    const geography = record.geography
    if (geography === 'Global' || !allowedGeographies.has(geography)) return
    // Use aggregated parent-segment rows only for consistent geography totals
    if (record.aggregation_level !== 2) return

    const value = record.time_series[year] || 0
    geographyTotals.set(geography, (geographyTotals.get(geography) || 0) + value)
  })

  return geographyTotals
}

/**
 * Calculate top regions based on market value for a specific year
 * @param data - The comparison data
 * @param year - The year to evaluate (default 2023)
 * @param topN - Number of top regions to return (default 3)
 * @returns Array of top region names
 */
export function getTopRegionsByMarketValue(
  data: ComparisonData | null,
  year: number = 2023,
  topN: number = 3
): string[] {
  if (!data) return []

  const regions = getRegionNames(data)
  const regionSet = new Set(regions)
  const records = data.data.value.geography_segment_matrix
  const geographyTotals = getGeographyMarketTotals(records, year, regionSet)

  return regions
    .map(region => ({ region, total: geographyTotals.get(region) || 0 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, topN)
    .map(({ region }) => region)
}

/**
 * Get all first-level segments for a given segment type
 * @param data - The comparison data
 * @param segmentType - The segment type to get segments for
 * @returns Array of first-level segment names
 */
export function getFirstLevelSegments(
  data: ComparisonData | null,
  segmentType: string
): string[] {
  if (!data) return []

  const segmentDimension = data.dimensions.segments[segmentType]
  if (!segmentDimension) return []

  const hierarchy = segmentDimension.hierarchy || {}
  const allSegments = segmentDimension.items || []

  // Find root segments (those that are parents but not children of any other segment)
  const allChildren = new Set(Object.values(hierarchy).flat())
  const firstLevelSegments: string[] = []

  // Add all segments that have children but are not children themselves
  Object.keys(hierarchy).forEach(parent => {
    if (!allChildren.has(parent) && hierarchy[parent].length > 0) {
      firstLevelSegments.push(parent)
    }
  })

  // Also add standalone segments that are neither parents nor children
  allSegments.forEach(segment => {
    if (!allChildren.has(segment) && !hierarchy[segment]) {
      firstLevelSegments.push(segment)
    }
  })

  return firstLevelSegments.sort()
}

/**
 * Get the first available segment type from the data
 * @param data - The comparison data
 * @returns The first segment type name or null
 */
export function getFirstSegmentType(data: ComparisonData | null): string | null {
  if (!data || !data.dimensions.segments) return null
  
  const segmentTypes = Object.keys(data.dimensions.segments)
  return segmentTypes.length > 0 ? segmentTypes[0] : null
}

/**
 * Calculate top regions based on CAGR (Compound Annual Growth Rate)
 * @param data - The comparison data
 * @param topN - Number of top regions to return (default 2)
 * @returns Array of top region names sorted by CAGR
 */
export function getTopRegionsByCAGR(
  data: ComparisonData | null,
  topN: number = 2
): string[] {
  if (!data) return []

  const regions = getRegionNames(data)
  const regionSet = new Set(regions)
  const records = data.data.value.geography_segment_matrix
  const geographyCAGRs = new Map<string, number[]>()

  records.forEach((record: DataRecord) => {
    const geography = record.geography
    if (geography === 'Global' || !regionSet.has(geography)) return
    if (record.aggregation_level !== 2) return
    if (record.cagr === undefined || record.cagr === null) return

    const cagrs = geographyCAGRs.get(geography) || []
    cagrs.push(record.cagr)
    geographyCAGRs.set(geography, cagrs)
  })

  return regions
    .map(region => {
      const cagrs = geographyCAGRs.get(region) || []
      const avgCAGR = cagrs.length > 0
        ? cagrs.reduce((a, b) => a + b, 0) / cagrs.length
        : -Infinity
      return { region, avgCAGR }
    })
    .sort((a, b) => b.avgCAGR - a.avgCAGR)
    .slice(0, topN)
    .map(({ region }) => region)
}

/**
 * Calculate top countries based on CAGR (Compound Annual Growth Rate)
 * @param data - The comparison data
 * @param topN - Number of top countries to return (default 5)
 * @returns Array of top country names sorted by CAGR
 */
export function getTopCountriesByCAGR(
  data: ComparisonData | null,
  topN: number = 5
): string[] {
  if (!data) return []

  const countries = getCountryNames(data)
  const countrySet = new Set(countries)
  const records = data.data.value.geography_segment_matrix
  const geographyCAGRs = new Map<string, number[]>()

  records.forEach((record: DataRecord) => {
    const geography = record.geography
    if (geography === 'Global' || !countrySet.has(geography)) return
    if (record.aggregation_level !== 2) return
    if (record.cagr === undefined || record.cagr === null) return

    const cagrs = geographyCAGRs.get(geography) || []
    cagrs.push(record.cagr)
    geographyCAGRs.set(geography, cagrs)
  })

  return countries
    .map(country => {
      const cagrs = geographyCAGRs.get(country) || []
      const avgCAGR = cagrs.length > 0
        ? cagrs.reduce((a, b) => a + b, 0) / cagrs.length
        : -Infinity
      return { country, avgCAGR }
    })
    .sort((a, b) => b.avgCAGR - a.avgCAGR)
    .slice(0, topN)
    .map(({ country }) => country)
}

/**
 * Create dynamic filter configuration for Top Market preset
 * @param data - The comparison data
 * @returns Partial FilterState with dynamic values
 */
export function createTopMarketFilters(data: ComparisonData | null): Partial<FilterState> {
  const topRegions = getTopRegionsByMarketValue(data, 2023, 3)
  const firstSegmentType = getFirstSegmentType(data)
  const firstLevelSegments = firstSegmentType
    ? getFirstLevelSegments(data, firstSegmentType)
    : []

  return {
    viewMode: 'geography-mode', // Geography on X-axis, segments as series
    geographies: topRegions,
    segments: firstLevelSegments,
    segmentType: firstSegmentType || 'By Product Type',
    yearRange: [2023, 2027],
    dataType: 'value'
  }
}

/**
 * Create dynamic filter configuration for Growth Leaders preset
 * Identifies top 2 regions with highest CAGR and uses first segment type with all first-level segments
 */
export function createGrowthLeadersFilters(data: ComparisonData | null): Partial<FilterState> {
  if (!data) return {
    viewMode: 'geography-mode',
    yearRange: [2025, 2031],
    dataType: 'value'
  }

  // Get top 2 regions with highest CAGR
  const topRegions = getTopRegionsByCAGR(data, 2)
  const firstSegmentType = getFirstSegmentType(data)
  const firstLevelSegments = firstSegmentType
    ? getFirstLevelSegments(data, firstSegmentType)
    : []

  return {
    viewMode: 'geography-mode', // Geography on X-axis, segments as series
    geographies: topRegions,
    segments: firstLevelSegments,
    segmentType: firstSegmentType || 'By Product Type',
    yearRange: [2025, 2031],
    dataType: 'value'
  }
}

/**
 * Create dynamic filter configuration for Emerging Markets preset
 * Identifies top 5 countries with highest CAGR and uses first segment type with all first-level segments
 */
export function createEmergingMarketsFilters(data: ComparisonData | null): Partial<FilterState> {
  if (!data) return {
    viewMode: 'geography-mode',
    yearRange: [2025, 2031],
    dataType: 'value'
  }

  // Get top 5 countries with highest CAGR
  const topCountries = getTopCountriesByCAGR(data, 5)
  const firstSegmentType = getFirstSegmentType(data)
  const firstLevelSegments = firstSegmentType
    ? getFirstLevelSegments(data, firstSegmentType)
    : []

  return {
    viewMode: 'geography-mode', // Geography on X-axis, segments as series
    geographies: topCountries,
    segments: firstLevelSegments,
    segmentType: firstSegmentType || 'By Product Type',
    yearRange: [2025, 2031],
    dataType: 'value'
  }
}
