import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  calendarApi
  
  
} from '@/lib/api'
import type {CalendarEvent, CreateCalendarEventDto} from '@/lib/api';
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Edit,
  Calendar,
  X,
} from 'lucide-react'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** Compare a calendar day against an event's date range using plain string comparison */
function dayInRange(
  year: number,
  month: number,
  day: number,
  startDate: string,
  endDate: string,
): boolean {
  const d = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const s = startDate.split('T')[0]
  const e = endDate.split('T')[0]
  return d >= s && d <= e
}

export default function CalendarPage() {
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<CreateCalendarEventDto>({
    title: '',
    description: '',
    startDate: '',
    endDate: '',
  })

  const queryClient = useQueryClient()

  const { data: events = [] } = useQuery<CalendarEvent[]>({
    queryKey: ['calendar'],
    queryFn: async () => calendarApi.getAll(),
    select: (response) => {
      if (Array.isArray(response)) {return response}
      return (response as { data: CalendarEvent[] }).data ?? []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: CreateCalendarEventDto) => calendarApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['calendar'] })
      setShowForm(false)
      resetForm()
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: CreateCalendarEventDto }) =>
      calendarApi.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['calendar'] })
      setShowForm(false)
      setEditingId(null)
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: calendarApi.delete,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['calendar'] }),
  })

  const resetForm = () =>
    { setForm({ title: '', description: '', startDate: '', endDate: '' }); }

  // Build month grid
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const gridDays: (number | null)[] = []
  for (let index = 0; index < firstDayOfMonth; index++) {gridDays.push(null)}
  for (let d = 1; d <= daysInMonth; d++) {gridDays.push(d)}
  while (gridDays.length % 7 !== 0) {gridDays.push(null)}

  const eventsForDay = (day: number) =>
    events.filter((e) =>
      dayInRange(viewYear, viewMonth, day, e.startDate, e.endDate),
    )

  const goToPrevious = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear(viewYear - 1)
    } else {setViewMonth(viewMonth - 1)}
    setSelectedDay(null)
  }

  const goToNext = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear(viewYear + 1)
    } else {setViewMonth(viewMonth + 1)}
    setSelectedDay(null)
  }

  const openAdd = (day?: number) => {
    const d = day ?? selectedDay
    if (d) {
      const dateString = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      setForm({
        title: '',
        description: '',
        startDate: dateString,
        endDate: dateString,
      })
    } else {
      resetForm()
    }
    setEditingId(null)
    setShowForm(true)
  }

  const startEdit = (event: CalendarEvent) => {
    setEditingId(event.id)
    setForm({
      title: event.title,
      description: event.description ?? '',
      startDate: event.startDate.split('T')[0],
      endDate: event.endDate.split('T')[0],
    })
    setShowForm(true)
  }

  const handleSubmit = () => {
    if (!form.title.trim()) {return}
    if (editingId) {updateMutation.mutate({ id: editingId, data: form })}
    else {createMutation.mutate(form)}
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    resetForm()
  }

  const isToday = (day: number) =>
    today.getFullYear() === viewYear &&
    today.getMonth() === viewMonth &&
    today.getDate() === day

  const upcomingEvents = events
    .filter(
      (e) => e.startDate.split('T')[0] >= today.toISOString().split('T')[0],
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 5)

  const selectedDayEvents = selectedDay ? eventsForDay(selectedDay) : []

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Calendar className="h-7 w-7 text-indigo-600" />
          <h1 className="text-2xl font-bold text-gray-900">Calendar</h1>
        </div>
        <Button size="sm" onClick={() => { openAdd(); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Event
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar grid */}
        <div className="lg:col-span-2">
          {/* Navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={goToPrevious}
              className="p-2 rounded-md hover:bg-gray-100 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-semibold">
              {MONTHS[viewMonth]} {viewYear}
            </h2>
            <button
              onClick={goToNext}
              className="p-2 rounded-md hover:bg-gray-100 transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <Card>
            <CardContent className="p-3">
              {/* Day headers */}
              <div className="grid grid-cols-7 mb-1">
                {DAYS.map((d) => (
                  <div
                    key={d}
                    className="text-center text-xs font-medium text-gray-400 py-1"
                  >
                    {d}
                  </div>
                ))}
              </div>

              {/* Grid cells */}
              <div className="grid grid-cols-7 gap-0.5">
                {gridDays.map((day, index) => {
                  if (!day) {return <div key={index} className="h-14" />}

                  const dayEvents = eventsForDay(day)
                  const todayCell = isToday(day)
                  const selected = selectedDay === day

                  return (
                    <button
                      key={index}
                      onClick={() => { setSelectedDay(selected ? null : day); }}
                      className={`h-14 p-1.5 rounded-lg text-left flex flex-col transition-colors ${
                        selected
                          ? 'bg-indigo-100 ring-2 ring-indigo-500'
                          : todayCell
                            ? 'bg-indigo-50 hover:bg-indigo-100'
                            : 'hover:bg-gray-50'
                      }`}
                    >
                      <span
                        className={`text-sm font-medium leading-none ${
                          todayCell
                            ? 'text-indigo-600 font-bold'
                            : 'text-gray-800'
                        }`}
                      >
                        {day}
                      </span>
                      <div className="flex flex-wrap gap-0.5 mt-1">
                        {dayEvents.slice(0, 3).map((e, ei) => (
                          <div
                            key={ei}
                            className="w-1.5 h-1.5 rounded-full bg-indigo-400"
                            title={e.title}
                          />
                        ))}
                        {dayEvents.length > 3 && (
                          <span className="text-[9px] text-gray-400 leading-none">
                            +{dayEvents.length - 3}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right panel */}
        <div className="space-y-4">
          {/* Form */}
          {showForm ? <Card className="border-indigo-200">
              <CardContent className="pt-4 space-y-3 pb-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">
                    {editingId ? 'Edit Event' : 'New Event'}
                  </h3>
                  <button onClick={closeForm}>
                    <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                  </button>
                </div>
                <Input
                  placeholder="Event title *"
                  value={form.title}
                  onChange={(e) => { setForm({ ...form, title: e.target.value }); }}
                  className="h-8 text-sm"
                />
                <Input
                  placeholder="Description"
                  value={form.description ?? ''}
                  onChange={(e) =>
                    { setForm({ ...form, description: e.target.value }); }
                  }
                  className="h-8 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-500">Start</label>
                    <Input
                      type="date"
                      value={form.startDate}
                      onChange={(e) =>
                        { setForm({ ...form, startDate: e.target.value }); }
                      }
                      className="h-8 text-sm mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">End</label>
                    <Input
                      type="date"
                      value={form.endDate}
                      onChange={(e) =>
                        { setForm({ ...form, endDate: e.target.value }); }
                      }
                      className="h-8 text-sm mt-0.5"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleSubmit}
                    disabled={
                      !form.title.trim() ||
                      createMutation.isPending ||
                      updateMutation.isPending
                    }
                    className="h-7 text-xs"
                  >
                    {editingId ? 'Update' : 'Save'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={closeForm}
                    className="h-7 text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card> : null}

          {/* Selected day events */}
          {selectedDay && !showForm ? <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-gray-900">
                  {MONTHS[viewMonth]} {selectedDay}
                </h3>
                <Button
                  size="sm"
                  onClick={() => { openAdd(selectedDay); }}
                  className="h-7 text-xs"
                >
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
              {selectedDayEvents.length === 0 ? (
                <p className="text-sm text-gray-400">No events on this day.</p>
              ) : (
                <div className="space-y-2">
                  {selectedDayEvents.map((event) => (
                    <Card
                      key={event.id}
                      className="border-l-4 border-l-indigo-400"
                    >
                      <CardContent className="py-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {event.title}
                          </p>
                          {event.description ? <p className="text-xs text-gray-500 mt-0.5 truncate">
                              {event.description}
                            </p> : null}
                          <p className="text-xs text-gray-400 mt-0.5">
                            {new Date(event.startDate).toLocaleDateString()} –{' '}
                            {new Date(event.endDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => { startEdit(event); }}
                            className="text-gray-400 hover:text-indigo-600 transition-colors"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => { deleteMutation.mutate(event.id); }}
                            className="text-gray-400 hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div> : null}

          {/* Upcoming events list */}
          {!showForm && !selectedDay && (
            <div>
              <h3 className="font-semibold text-gray-900 mb-3">
                Upcoming Events
              </h3>
              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-gray-400">No upcoming events.</p>
              ) : (
                <div className="space-y-2">
                  {upcomingEvents.map((event) => {
                    const d = new Date(event.startDate)
                    return (
                      <button
                        key={event.id}
                        onClick={() => {
                          setViewYear(d.getFullYear())
                          setViewMonth(d.getMonth())
                          setSelectedDay(d.getDate())
                        }}
                        className="w-full text-left flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-9 h-9 bg-indigo-100 rounded-lg flex flex-col items-center justify-center shrink-0">
                          <span className="text-[10px] text-indigo-400 font-medium leading-none">
                            {MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}
                          </span>
                          <span className="text-sm font-bold text-indigo-700 leading-tight">
                            {d.getDate()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {event.title}
                          </p>
                          {event.description ? <p className="text-xs text-gray-400 truncate">
                              {event.description}
                            </p> : null}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Empty state when nothing selected */}
          {!showForm && !selectedDay && upcomingEvents.length === 0 && (
            <div className="text-center text-gray-400 py-8">
              <Calendar className="h-10 w-10 mx-auto mb-2 text-gray-200" />
              <p className="text-sm">Click a day to view or add events</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
