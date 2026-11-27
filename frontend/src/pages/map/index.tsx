import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mapApi, type MapLocation, type CreateMapLocationDto } from '@/lib/api'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MapPin, Navigation, Plus, Trash2, X } from 'lucide-react'

interface GeoPos {
  lat: number
  lon: number
}

function getMapSrc(lat: number, lon: number, zoom = 0.04): string {
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lon - zoom},${lat - zoom},${lon + zoom},${lat + zoom}&layer=mapnik&marker=${lat},${lon}`
}

export default function MapPage() {
  const [currentPos, setCurrentPos] = useState<GeoPos | null>(null)
  const [mapCenter, setMapCenter] = useState<GeoPos | null>(null)
  const [locationName, setLocationName] = useState('')
  const [geoError, setGeoError] = useState('')
  const [geoLoading, setGeoLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')

  const queryClient = useQueryClient()

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGeoLoading(false)
      setGeoError('Geolocation not supported')
      const def = { lat: 52.2297, lon: 21.0122 }
      setCurrentPos(def)
      setMapCenter(def)
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        const p: GeoPos = { lat: latitude, lon: longitude }
        setCurrentPos(p)
        setMapCenter(p)
        setGeoLoading(false)
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
            { headers: { 'Accept-Language': 'en' } },
          )
          const data = (await res.json()) as {
            address: {
              city?: string
              town?: string
              village?: string
              county?: string
              country?: string
            }
          }
          const city =
            data.address.city ||
            data.address.town ||
            data.address.village ||
            data.address.county ||
            ''
          setLocationName(
            `${city}${city && data.address.country ? ', ' : ''}${data.address.country ?? ''}`,
          )
        } catch {
          // ignore reverse geocode failure
        }
      },
      () => {
        setGeoLoading(false)
        setGeoError('Location access denied')
        const def = { lat: 52.2297, lon: 21.0122 }
        setCurrentPos(def)
        setMapCenter(def)
        setLocationName('Warsaw, Poland (default)')
      },
    )
  }, [])

  const { data: locations = [] } = useQuery<MapLocation[]>({
    queryKey: ['map'],
    queryFn: () => mapApi.getAll(),
    select: (response) => {
      if (Array.isArray(response)) return response
      return (response as { data: MapLocation[] }).data ?? []
    },
  })

  const createMutation = useMutation({
    mutationFn: (data: CreateMapLocationDto) => mapApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['map'] })
      setShowAddForm(false)
      setNewName('')
      setNewDesc('')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: mapApi.delete,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['map'] }),
  })

  const saveCurrentLocation = () => {
    if (!currentPos || !newName.trim()) return
    createMutation.mutate({
      name: newName.trim(),
      latitude: currentPos.lat,
      longitude: currentPos.lon,
      description: newDesc || undefined,
    })
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <MapPin className="h-7 w-7 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Map</h1>
            {locationName && (
              <p className="text-sm text-gray-500 flex items-center gap-1">
                <Navigation className="h-3.5 w-3.5" /> {locationName}
              </p>
            )}
            {geoError && !locationName && (
              <p className="text-sm text-gray-400">{geoError}</p>
            )}
          </div>
        </div>
        {currentPos && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMapCenter({ ...currentPos })}
          >
            <Navigation className="h-4 w-4 mr-2" /> My Location
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Map iframe */}
        <div className="lg:col-span-3">
          {mapCenter ? (
            <iframe
              key={`${mapCenter.lat.toFixed(5)},${mapCenter.lon.toFixed(5)}`}
              src={getMapSrc(mapCenter.lat, mapCenter.lon)}
              className="w-full h-[520px] rounded-xl border shadow-sm"
              title="OpenStreetMap"
              allowFullScreen
            />
          ) : (
            <div className="w-full h-[520px] rounded-xl border bg-gray-50 flex items-center justify-center text-gray-400">
              {geoLoading ? 'Getting your location…' : 'Map unavailable'}
            </div>
          )}
          <p className="text-xs text-gray-400 mt-1 text-right">
            ©{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              OpenStreetMap
            </a>{' '}
            contributors
          </p>
        </div>

        {/* Sidebar */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900 text-sm">
              Saved Locations
            </h2>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="text-indigo-600 hover:text-indigo-800 transition-colors"
              title="Save current location"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          {showAddForm && currentPos && (
            <Card className="border-indigo-200 bg-indigo-50">
              <CardContent className="pt-3 space-y-2 pb-3">
                <p className="text-xs text-gray-500">
                  📍 {currentPos.lat.toFixed(5)}, {currentPos.lon.toFixed(5)}
                </p>
                <Input
                  placeholder="Location name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="text-sm h-8"
                />
                <Input
                  placeholder="Description (optional)"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="text-sm h-8"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={saveCurrentLocation}
                    disabled={!newName.trim()}
                    className="h-7 text-xs"
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAddForm(false)}
                    className="h-7 text-xs"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {locations.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">
                No saved locations yet.
                <br />
                <span className="text-xs">
                  Click + to save your current position.
                </span>
              </p>
            ) : (
              locations.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() =>
                    setMapCenter({
                      lat: Number(loc.latitude),
                      lon: Number(loc.longitude),
                    })
                  }
                  className={`w-full text-left p-3 rounded-lg border hover:bg-gray-50 transition-colors group ${
                    mapCenter &&
                    Math.abs(mapCenter.lat - Number(loc.latitude)) < 0.001 &&
                    Math.abs(mapCenter.lon - Number(loc.longitude)) < 0.001
                      ? 'border-indigo-400 bg-indigo-50'
                      : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-indigo-600 shrink-0" />
                        {loc.name}
                      </p>
                      {loc.description && (
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {loc.description}
                        </p>
                      )}
                      <p className="text-xs text-gray-400 mt-0.5">
                        {Number(loc.latitude).toFixed(4)},{' '}
                        {Number(loc.longitude).toFixed(4)}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteMutation.mutate(loc.id)
                      }}
                      className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all shrink-0 ml-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
