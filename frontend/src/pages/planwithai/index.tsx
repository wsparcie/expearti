import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  recommendationApi,
  tripApi
  
  
  
} from '@/lib/api'
import type {Recommendation, CreateRecommendationDto, Trip, SuggestionDto} from '@/lib/api';
import { useAuth } from '@/components/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Lightbulb,
  MapPin,
  Utensils,
  Star,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react'

const TYPES = [
  { value: 'place', label: 'Places', icon: MapPin, color: 'text-blue-600' },
  {
    value: 'food',
    label: 'Food & Dining',
    icon: Utensils,
    color: 'text-orange-600',
  },
  { value: 'event', label: 'Events', icon: Star, color: 'text-purple-600' },
  { value: 'other', label: 'Other', icon: Lightbulb, color: 'text-gray-600' },
]

const SUGGESTIONS: Record<string, CreateRecommendationDto[]> = {
  place: [
    {
      type: 'place',
      name: 'Old Town Walking Tour',
      description: 'Explore the historic city center on foot',
    },
    {
      type: 'place',
      name: 'Local Museum',
      description: 'Learn about regional history and culture',
    },
    {
      type: 'place',
      name: 'Scenic Viewpoint',
      description: 'Best panoramic views of the area',
    },
  ],
  food: [
    {
      type: 'food',
      name: 'Traditional Restaurant',
      description: 'Authentic local cuisine at reasonable prices',
    },
    {
      type: 'food',
      name: 'Street Food Market',
      description: 'Try local snacks and street food',
    },
    {
      type: 'food',
      name: 'Rooftop Café',
      description: 'Great views with coffee and light meals',
    },
  ],
  event: [
    {
      type: 'event',
      name: 'Local Cultural Festival',
      description: 'Seasonal event showcasing local arts',
    },
    {
      type: 'event',
      name: 'Guided Boat Tour',
      description: 'See the city from the water',
    },
    {
      type: 'event',
      name: 'Evening Concert',
      description: 'Live music in the city center',
    },
  ],
}

export default function PlanWithAIPage() {
  const { isAuthenticated, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const queryClient = useQueryClient()
  const [activeType, setActiveType] = useState('place')
  const [form, setForm] = useState<CreateRecommendationDto>({
    type: 'place',
    name: '',
    description: '',
  })
  const [showForm, setShowForm] = useState(false)
  const [tripId, setTripId] = useState<number | null>(null)
  const [generated, setGenerated] = useState<Record<string, SuggestionDto[]>>({})

  const { data: trips = [] } = useQuery<Trip[]>({
    queryKey: ['trips'],
    queryFn: async () => tripApi.getAll(),
    enabled: isAuthenticated,
  })

  const { data: recommendations = [], isLoading } = useQuery<Recommendation[]>({
    queryKey: ['recommendations'],
    queryFn: async () => recommendationApi.getAll(),
    enabled: isAuthenticated,
    select: (response) => {
      if (Array.isArray(response)) {return response}
      if ((response as { data: Recommendation[] }).data)
        {return (response as { data: Recommendation[] }).data}
      return []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: CreateRecommendationDto) =>
      recommendationApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recommendations'] })
      setForm({ type: activeType, name: '', description: '' })
      setShowForm(false)
    },
  })

  const suggestMutation = useMutation({
    mutationFn: async (vars: { tripId: number; type: string }) =>
      recommendationApi.suggest(vars.tripId, vars.type),
    onSuccess: (items, vars) => {
      setGenerated((previous) => ({ ...previous, [vars.type]: items }))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => recommendationApi.delete(id),
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: ['recommendations'] }),
  })

  const activeRecs = recommendations.filter((r) => r.type === activeType)
  const openTrips = trips.filter((t) => !t.isArchived)
  const selectedTrip =
    openTrips.find((t) => t.id === tripId) ?? openTrips[0] ?? null
  const activeTripDestination = selectedTrip?.destination
  const shownSuggestions: SuggestionDto[] =
    generated[activeType] ?? SUGGESTIONS[activeType] ?? []

  const handleAddSuggestion = (s: CreateRecommendationDto) => {
    createMutation.mutate(s)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Lightbulb className="h-7 w-7 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Plan with AI</h1>
            {activeTripDestination ? <p className="text-sm text-gray-500">
                Planning for: {activeTripDestination}
              </p> : null}
          </div>
        </div>
        {isAdmin ? <Button
          onClick={() => {
            setShowForm(true)
            setForm({ type: activeType, name: '', description: '' })
          }}
        >
          <Plus className="h-4 w-4 mr-2" /> Add Recommendation
        </Button> : null}
      </div>

      {/* Type tabs */}
      <div className="flex space-x-2 border-b">
        {TYPES.map(({ value, label, icon: Icon, color }) => (
          <button
            key={value}
            onClick={() => {
              setActiveType(value)
              setShowForm(false)
            }}
            className={`flex items-center space-x-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeType === value
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon className={`h-4 w-4 ${activeType === value ? color : ''}`} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Add form */}
      {isAdmin && showForm ? <Card className="border-indigo-200 bg-indigo-50">
          <CardContent className="pt-4 space-y-3">
            <Input
              placeholder="Name"
              value={form.name}
              onChange={(e) => { setForm({ ...form, name: e.target.value }); }}
            />
            <Input
              placeholder="Description (optional)"
              value={form.description ?? ''}
              onChange={(e) =>
                { setForm({ ...form, description: e.target.value }); }
              }
            />
            <div className="flex space-x-2">
              <Button
                onClick={() =>
                  { createMutation.mutate({ ...form, type: activeType }); }
                }
                disabled={!form.name.trim() || createMutation.isPending}
                size="sm"
              >
                Save
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setShowForm(false); }}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card> : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Your recommendations */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
            Your list
          </h2>
          {isLoading ? (
            <p className="text-gray-400 text-sm">Loading…</p>
          ) : activeRecs.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-gray-400">
                <p>
                  No{' '}
                  {TYPES.find(
                    (t) => t.value === activeType,
                  )?.label.toLowerCase()}{' '}
                  yet.
                </p>
                <p className="text-sm mt-1">
                  Add one manually or pick from the suggestions →
                </p>
              </CardContent>
            </Card>
          ) : (
            activeRecs.map((r) => (
              <Card key={r.id}>
                <CardContent className="flex items-start justify-between py-4">
                  <div>
                    <p className="font-medium text-gray-900">{r.name}</p>
                    {r.description ? <p className="text-sm text-gray-500 mt-0.5">
                        {r.description}
                      </p> : null}
                  </div>
                  {isAdmin ? <button aria-label="Delete"
                    onClick={() => { deleteMutation.mutate(r.id); }}
                    className="text-gray-400 hover:text-red-500 transition-colors ml-4 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button> : null}
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* AI suggestions */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide flex items-center space-x-1">
            <Wand2 className="h-4 w-4" />
            <span>Suggestions</span>
          </h2>
          {selectedTrip ? (
            <div className="space-y-2">
              {openTrips.length > 1 ? (
                <select
                  value={selectedTrip.id}
                  onChange={(e) => {
                    setTripId(Number(e.target.value))
                    setGenerated({})
                  }}
                  className="w-full rounded border border-gray-300 px-2 py-1 text-sm"
                >
                  {openTrips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                disabled={suggestMutation.isPending}
                onClick={() => {
                  suggestMutation.mutate({
                    tripId: selectedTrip.id,
                    type: activeType,
                  })
                }}
              >
                <Wand2 className="h-4 w-4 mr-2" />
                {suggestMutation.isPending
                  ? 'Thinking…'
                  : 'Suggest with AI'}
              </Button>
              {suggestMutation.isError ? (
                <p className="text-xs text-red-500">
                  AI is not available right now, try again in a minute.
                </p>
              ) : null}
            </div>
          ) : null}
          {shownSuggestions.map((s, index) => (
            <Card
              key={index}
              className="border-dashed hover:border-indigo-300 transition-colors"
            >
              <CardContent className="py-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-gray-800 text-sm">
                      {s.name}
                    </p>
                    {s.description ? <p className="text-xs text-gray-500 mt-0.5">
                        {s.description}
                      </p> : null}
                  </div>
                  {isAdmin ? <button
                    onClick={() => { handleAddSuggestion(s); }}
                    disabled={createMutation.isPending}
                    className="ml-3 shrink-0 text-indigo-600 hover:text-indigo-800 transition-colors"
                    title="Add to list"
                  >
                    <Plus className="h-4 w-4" />
                  </button> : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
