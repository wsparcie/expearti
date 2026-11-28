import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { newsApi   } from '@/lib/api'
import type {News, CreateNewsDto} from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/components/contexts/AuthContext'
import { Input } from '@/components/ui/input'
import {
  Newspaper,
  MapPin,
  ExternalLink,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react'

interface WikiNewsItem {
  story: string
  links?: WikiArticle[]
}

interface WikiArticle {
  title: string
  extract?: string
  description?: string
  thumbnail?: { source: string; width: number; height: number }
  content_urls?: { desktop: { page: string } }
}

interface WikiFeaturedResponse {
  news?: WikiNewsItem[]
}

function stripWikiMarkup(text: string): string {
  return text
    .replaceAll(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replaceAll(/\[\[([^\]]+)\]\]/g, '$1')
    .replaceAll(/\{\{[^}]+\}\}/g, '')
    .replaceAll(/<[^>]+>/g, '')
    .replaceAll('\'\'\'', '')
    .replaceAll('\'\'', '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

interface GeoLocation {
  city?: string
  country?: string
  lat?: number
  lon?: number
}

export default function NewsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [location, setLocation] = useState<GeoLocation>({})
  const [geoError, setGeoError] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [showManual, setShowManual] = useState(false)
  const [form, setForm] = useState<CreateNewsDto>({
    title: '',
    content: '',
    publishedAt: new Date().toISOString().split('T')[0],
  })

  const queryClient = useQueryClient()
  const today = new Date()

  // Geolocation
  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation not supported')
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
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
          setLocation({
            city:
              data.address.city ||
              data.address.town ||
              data.address.village ||
              data.address.county,
            country: data.address.country,
            lat: latitude,
            lon: longitude,
          })
        } catch {
          setLocation({ lat: latitude, lon: longitude })
        }
      },
      () => { setGeoError('Location access denied'); },
    )
  }, [])

  // Wikipedia Featured Feed
  const {
    data: wikiData,
    isLoading: wikiLoading,
    refetch,
  } = useQuery<WikiFeaturedResponse>({
    queryKey: ['wiki-news', today.toDateString()],
    queryFn: async () => {
      const year = today.getFullYear()
      const month = String(today.getMonth() + 1).padStart(2, '0')
      const day = String(today.getDate()).padStart(2, '0')
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/feed/featured/${year}/${month}/${day}`,
      )
      if (!res.ok) {throw new Error('Failed to fetch news')}
      return res.json() as Promise<WikiFeaturedResponse>
    },
    staleTime: 1000 * 60 * 60,
    retry: 1,
  })

  // Manual news from backend
  const { data: manualNews = [] } = useQuery<News[]>({
    queryKey: ['news'],
    queryFn: async () => newsApi.getAll(),
    select: (response) => {
      if (Array.isArray(response)) {return response}
      return (response as { data: News[] }).data ?? []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: CreateNewsDto) => newsApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['news'] })
      setShowAddForm(false)
      setForm({
        title: '',
        content: '',
        publishedAt: new Date().toISOString().split('T')[0],
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: newsApi.delete,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['news'] }),
  })

  const newsItems = wikiData?.news ?? []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center space-x-3">
            <Newspaper className="h-7 w-7 text-indigo-600" />
            <h1 className="text-2xl font-bold text-gray-900">News</h1>
          </div>
          <div className="mt-1 space-y-0.5">
            {location.city ? (
              <p className="text-sm text-gray-500 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {location.city}, {location.country}
              </p>
            ) : geoError ? (
              <p className="text-sm text-gray-400 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {geoError}
              </p>
            ) : (
              <p className="text-sm text-gray-400">Detecting location…</p>
            )}
            <p className="text-xs text-gray-400">
              {today.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}{' '}
              · Source: Wikipedia
            </p>
          </div>
        </div>
        <button
          onClick={async () => refetch()}
          className="p-2 text-gray-400 hover:text-indigo-600 transition-colors"
          title="Refresh"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {/* Wikipedia News */}
      {wikiLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((index) => (
            <div
              key={index}
              className="h-28 rounded-lg bg-gray-100 animate-pulse"
            />
          ))}
        </div>
      ) : newsItems.length > 0 ? (
        <div className="space-y-4">
          {newsItems.map((item, index) => {
            const headline = stripWikiMarkup(item.story)
            const mainLink = item.links?.[0]
            return (
              <Card key={index} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-4 flex gap-4">
                  {mainLink?.thumbnail?.source ? <img
                      src={mainLink.thumbnail.source}
                      alt={mainLink.title}
                      className="w-20 h-20 object-cover rounded-md shrink-0"
                    /> : null}
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 leading-snug">
                      {headline}
                    </p>
                    {mainLink?.extract ? <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                        {mainLink.extract}
                      </p> : null}
                    {mainLink?.content_urls?.desktop?.page ? <a
                        href={mainLink.content_urls.desktop.page}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-indigo-600 hover:underline mt-1.5 inline-flex items-center gap-1"
                      >
                        Read on Wikipedia <ExternalLink className="h-3 w-3" />
                      </a> : null}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-gray-400">
            <Newspaper className="h-10 w-10 mx-auto mb-3 text-gray-200" />
            <p>No news available for today.</p>
          </CardContent>
        </Card>
      )}

      {/* My Articles section */}
      <div className="border-t pt-4">
        <button
          onClick={() => { setShowManual(!showManual); }}
          className="flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900"
        >
          {showManual ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
          My Articles ({manualNews.length})
        </button>

        {showManual ? <div className="mt-4 space-y-4">
            {isAdmin ? <div className="flex justify-end">
              <Button size="sm" onClick={() => { setShowAddForm(!showAddForm); }}>
                <Plus className="h-4 w-4 mr-2" /> Add Article
              </Button>
            </div> : null}

            {isAdmin && showAddForm ? <Card className="border-indigo-200 bg-indigo-50">
                <CardContent className="pt-4 space-y-3">
                  <Input
                    placeholder="Title"
                    value={form.title}
                    onChange={(e) =>
                      { setForm({ ...form, title: e.target.value }); }
                    }
                  />
                  <textarea
                    placeholder="Content"
                    value={form.content}
                    onChange={(e) =>
                      { setForm({ ...form, content: e.target.value }); }
                    }
                    rows={3}
                    className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => { createMutation.mutate(form); }}
                      disabled={!form.title.trim() || createMutation.isPending}
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setShowAddForm(false); }}
                    >
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card> : null}

            {manualNews.length === 0 ? (
              <p className="text-sm text-gray-400">No saved articles yet.</p>
            ) : (
              manualNews.map((item) => (
                <Card key={item.id}>
                  <CardContent className="py-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {item.title}
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        {item.content}
                      </p>
                    </div>
                    {isAdmin ? <button
                      onClick={() => { deleteMutation.mutate(item.id); }}
                      className="text-gray-400 hover:text-red-500 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button> : null}
                  </CardContent>
                </Card>
              ))
            )}
          </div> : null}
      </div>
    </div>
  )
}
