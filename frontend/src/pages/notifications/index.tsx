import { useQuery } from '@tanstack/react-query'
import {
  activityApi,
  expenseApi,
  tripApi
  
  
  
} from '@/lib/api'
import type {Activity, Expense, Trip} from '@/lib/api';
import { useAuth } from '@/components/contexts/AuthContext'
import { Card, CardContent } from '@/components/ui/card'
import {
  Bell,
  AlertTriangle,
  CalendarCheck,
  DollarSign,
  Info,
} from 'lucide-react'
import { formatDate } from '@/lib/utils'

interface Notification {
  id: string
  type: 'warning' | 'info' | 'success'
  title: string
  description: string
  date: string
}

function buildNotifications(
  activities: Activity[],
  expenses: Expense[],
  trips: Trip[],
): Notification[] {
  const now = new Date()
  const notes: Notification[] = []

  // Upcoming activities in the next 7 days
  for (const a of activities) {
    if (!a.startDate || a.isArchived) {continue}
    const start = new Date(a.startDate)
    const diff = (start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    if (diff >= 0 && diff <= 7) {
      notes.push({
        id: `activity-${a.id}`,
        type: 'info',
        title: `Upcoming activity: ${a.name}`,
        description: `Starts ${formatDate(a.startDate)}${a.place ? ` at ${a.place}` : ''}`,
        date: a.startDate,
      })
    }
  }

  // Budget warnings: expense amount exceeds trip budget
  for (const trip of trips) {
    if (trip.isArchived || !trip.budget) {continue}
    const tripExpenses = expenses.filter(
      (e) => e.tripId === trip.id && !e.isArchived,
    )
    const total = tripExpenses.reduce((sum, e) => sum + (e.amount ?? 0), 0)
    if (total > trip.budget) {
      notes.push({
        id: `budget-over-${trip.id}`,
        type: 'warning',
        title: `Budget exceeded for "${trip.title}"`,
        description: `Spent ${total.toFixed(2)} of ${trip.budget.toFixed(2)} budget`,
        date: trip.updatedAt,
      })
    } else if (trip.budget > 0 && total / trip.budget >= 0.8) {
      notes.push({
        id: `budget-warn-${trip.id}`,
        type: 'warning',
        title: `Budget almost used for "${trip.title}"`,
        description: `${Math.round((total / trip.budget) * 100)}% of budget spent`,
        date: trip.updatedAt,
      })
    }
  }

  // Trips starting soon (next 3 days)
  for (const trip of trips) {
    if (!trip.startDate || trip.isArchived) {continue}
    const start = new Date(trip.startDate)
    const diff = (start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    if (diff >= 0 && diff <= 3) {
      notes.push({
        id: `trip-soon-${trip.id}`,
        type: 'success',
        title: `Trip starting soon: "${trip.title}"`,
        description: `Departs ${formatDate(trip.startDate)}${trip.destination ? ` to ${trip.destination}` : ''}`,
        date: trip.startDate,
      })
    }
  }

  // Sort: warnings first, then by date desc
  return notes.sort((a, b) => {
    if (a.type === 'warning' && b.type !== 'warning') {return -1}
    if (a.type !== 'warning' && b.type === 'warning') {return 1}
    return new Date(b.date).getTime() - new Date(a.date).getTime()
  })
}

const iconMap = {
  warning: <AlertTriangle className="h-5 w-5 text-amber-500" />,
  info: <CalendarCheck className="h-5 w-5 text-blue-500" />,
  success: <DollarSign className="h-5 w-5 text-green-500" />,
}

const bgMap = {
  warning: 'border-l-4 border-amber-400 bg-amber-50',
  info: 'border-l-4 border-blue-400 bg-blue-50',
  success: 'border-l-4 border-green-400 bg-green-50',
}

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth()

  const { data: activities = [] } = useQuery<Activity[]>({
    queryKey: ['activities'],
    queryFn: async () => activityApi.getAll(),
    enabled: isAuthenticated,
  })

  const { data: expenses = [] } = useQuery<Expense[]>({
    queryKey: ['expenses'],
    queryFn: async () => expenseApi.getAll(),
    enabled: isAuthenticated,
  })

  const { data: trips = [] } = useQuery<Trip[]>({
    queryKey: ['trips'],
    queryFn: async () => tripApi.getAll(),
    enabled: isAuthenticated,
  })

  const notifications = buildNotifications(activities, expenses, trips)

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3">
        <Bell className="h-7 w-7 text-indigo-600" />
        <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
        {notifications.length > 0 && (
          <span className="bg-indigo-100 text-indigo-700 text-sm font-semibold px-2.5 py-0.5 rounded-full">
            {notifications.length}
          </span>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Info className="h-12 w-12 text-gray-300 mb-4" />
            <p className="text-gray-500 text-lg font-medium">
              No notifications
            </p>
            <p className="text-gray-400 text-sm mt-1">
              Alerts about upcoming activities, trips, and budget warnings will
              appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-lg p-4 flex items-start space-x-3 ${bgMap[n.type]}`}
            >
              <div className="mt-0.5 shrink-0">{iconMap[n.type]}</div>
              <div>
                <p className="font-semibold text-gray-800">{n.title}</p>
                <p className="text-sm text-gray-600 mt-0.5">{n.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
