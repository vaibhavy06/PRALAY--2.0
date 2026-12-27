/**
 * Basemap tile URL resolution for Leaflet maps.
 *
 * If VITE_MAP_API_KEY is set (e.g. a MapTiler key), the dark MapTiler
 * style is used. Otherwise falls back to the free CARTO Dark Matter tiles.
 */
const MAP_API_KEY = (import.meta.env.VITE_MAP_API_KEY as string | undefined) ?? ''

export type BasemapStyle = 'dark' | 'satellite' | 'topo'

export function getBasemapUrl(style: BasemapStyle): string {
  if (MAP_API_KEY) {
    const maptilerStyle = style === 'satellite' ? 'satellite' : style === 'topo' ? 'outdoor' : 'dataviz-dark'
    return `https://api.maptiler.com/maps/${maptilerStyle}/{z}/{x}/{y}.png?key=${MAP_API_KEY}`
  }
  switch (style) {
    case 'satellite':
      return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    case 'topo':
      return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'
    default:
      return 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
  }
}

export function hasMapApiKey(): boolean {
  return MAP_API_KEY.length > 0
}
