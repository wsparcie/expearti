import axios from 'axios'

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const healthCheck = {
  checkBackend: async () => api.get('/wakacyjne/health').then((res) => res.data),
  checkFrontend: async () => {
    if (typeof window !== 'undefined') {
      return {
        status: 'ok',
        service: 'frontend',
        timestamp: new Date().toISOString(),
      };
    }
    return {
      status: 'ok',
      service: 'frontend',
      timestamp: new Date().toISOString(),
    };
  },
}

export enum ParticipantRole {
  ORGANIZER = 'ORGANIZER',
  PARTICIPANT = 'PARTICIPANT',
  GUEST = 'GUEST',
  DRIVER = 'DRIVER',
  VOLUNTEER = 'VOLUNTEER',
  OTHER = 'OTHER',
}

export enum TripCategory {
  BUSINESS = 'BUSINESS',
  VACATION = 'VACATION',
  FAMILY = 'FAMILY',
  PERSONAL = 'PERSONAL',
  WEEKEND = 'WEEKEND',
  OTHER = 'OTHER',
}

export enum ExpenseCategory {
  ACCOMMODATION = 'ACCOMMODATION',
  TRANSPORT = 'TRANSPORT',
  FOOD = 'FOOD',
  HEALTH = 'HEALTH',
  UTILITIES = 'UTILITIES',
  SHOPPING = 'SHOPPING',
  INSURANCE = 'INSURANCE',
  ENTERTAINMENT = 'ENTERTAINMENT',
  GIFT = 'GIFT',
  OTHER = 'OTHER',
}

export enum ActivityCategory {
  SIGHTSEEING = 'SIGHTSEEING',
  RELAXATION = 'RELAXATION',
  CULTURE = 'CULTURE',
  NATURE = 'NATURE',
  SPORTS = 'SPORTS',
  ENTERTAINMENT = 'ENTERTAINMENT',
  MEDIA = 'MEDIA',
  OTHER = 'OTHER',
}

export enum Role {
  ADMIN = 'ADMIN',
  TRIPCOORD = 'TRIPCOORD',
  USER = 'USER',
}

export interface Participant {
  id: number
  name: string
  role: ParticipantRole
  note?: string
  createdAt: string
  updatedAt: string
  isArchived: boolean
  trips?: Trip[]
  expenses?: Expense[]
}

export interface Trip {
  id: number
  title: string
  category: TripCategory
  destination?: string
  budget?: number
  startDate?: string
  endDate?: string
  accommodation?: string
  travelTime?: number
  travelDistance?: number
  note?: string
  createdAt: string
  updatedAt: string
  isArchived: boolean
  participants?: Participant[]
  expenses?: Expense[]
}

export interface Expense {
  id: number
  title: string
  category: ExpenseCategory
  recipientName?: string
  recipientIban?: string
  quantity?: number
  currency: string
  amount?: number
  budgetLeft?: number
  note?: string
  tripId?: number
  participantId?: number
  createdAt: string
  updatedAt: string
  isArchived: boolean
}

export interface Activity {
  id: number
  name: string
  category: ActivityCategory
  place?: string
  startDate?: string
  endDate?: string
  note?: string
  tripId?: number
  participantsIds?: number[]
  expensesIds?: number[]
  createdAt: string
  updatedAt: string
  isArchived: boolean
}

export interface User {
  email: string
  username: string | null
  role: Role
  note: string | null
  updatedAt: Date
  createdAt: Date
  isArchived: boolean
}

export interface CreateParticipantDto {
  name: string
  role: ParticipantRole
  note?: string
  tripsIds?: number[]
  expensesIds?: number[]
}

export interface CreateTripDto {
  title: string
  category: TripCategory
  destination?: string
  budget?: number
  startDate?: string
  endDate?: string
  accommodation?: string
  travelTime?: number
  travelDistance?: number
  note?: string
  participantsIds?: number[]
  expensesIds?: number[]
}

export interface CreateExpenseDto {
  title: string
  category: ExpenseCategory
  recipientName?: string
  recipientIban?: string
  quantity?: number
  currency: string
  amount?: number
  budgetLeft?: number
  note?: string
  participantId?: number
  tripId?: number
  idempotencyKey?: string
}

export interface CreateActivityDto {
  name: string
  category: ActivityCategory
  place?: string
  startDate?: string
  endDate?: string
  note?: string
  tripId?: number
  participantsIds?: number[]
  expensesIds?: number[]
}

export interface UpdateParticipantDto extends Partial<CreateParticipantDto> {
  updatedAt?: string
  isArchived?: boolean
}

export interface UpdateTripDto extends Partial<CreateTripDto> {
  updatedAt?: string
  isArchived?: boolean
}

export interface UpdateExpenseDto extends Partial<CreateExpenseDto> {
  updatedAt?: string
  isArchived?: boolean
}

export interface UpdateActivityDto extends Partial<CreateActivityDto> {
  updatedAt?: string
  isArchived?: boolean
}

export interface LoginDto {
  email: string
  password: string
}

export interface RegisterDto extends LoginDto {
  username?: string
  note?: string
}

export interface AuthResponseDto {
  token: string
  refreshToken: string
}

export interface UpdateUserDto {
  email?: string
  username?: string
  password?: string
  note?: string
  isArchived?: boolean
}

export const enumUtils = {
  getParticipantRoleLabel: (role: ParticipantRole): string => {
    const labels: Record<ParticipantRole, string> = {
      [ParticipantRole.ORGANIZER]: 'Organizer',
      [ParticipantRole.PARTICIPANT]: 'Participant',
      [ParticipantRole.GUEST]: 'Guest',
      [ParticipantRole.DRIVER]: 'Driver',
      [ParticipantRole.VOLUNTEER]: 'Volunteer',
      [ParticipantRole.OTHER]: 'Other',
    }
    return labels[role]
  },

  getTripCategoryLabel: (category: TripCategory): string => {
    const labels: Record<TripCategory, string> = {
      [TripCategory.BUSINESS]: 'Business',
      [TripCategory.VACATION]: 'Vacation',
      [TripCategory.FAMILY]: 'Family',
      [TripCategory.PERSONAL]: 'Personal',
      [TripCategory.WEEKEND]: 'Weekend',
      [TripCategory.OTHER]: 'Other',
    }
    return labels[category]
  },

  getActivityCategoryLabel: (category: ActivityCategory): string => {
    const labels: Record<ActivityCategory, string> = {
      [ActivityCategory.SIGHTSEEING]: 'Sightseeing',
      [ActivityCategory.RELAXATION]: 'Relaxation',
      [ActivityCategory.CULTURE]: 'Culture',
      [ActivityCategory.NATURE]: 'Nature',
      [ActivityCategory.SPORTS]: 'Sports',
      [ActivityCategory.ENTERTAINMENT]: 'Entertainment',
      [ActivityCategory.MEDIA]: 'Media',
      [ActivityCategory.OTHER]: 'Other',
    }
    return labels[category]
  },

  getExpenseCategoryLabel: (category: ExpenseCategory): string => {
    const labels: Record<ExpenseCategory, string> = {
      [ExpenseCategory.ACCOMMODATION]: 'Accommodation',
      [ExpenseCategory.TRANSPORT]: 'Transport',
      [ExpenseCategory.FOOD]: 'Food & Dining',
      [ExpenseCategory.HEALTH]: 'Health & Medical',
      [ExpenseCategory.UTILITIES]: 'Utilities',
      [ExpenseCategory.SHOPPING]: 'Shopping',
      [ExpenseCategory.INSURANCE]: 'Insurance',
      [ExpenseCategory.ENTERTAINMENT]: 'Entertainment',
      [ExpenseCategory.GIFT]: 'Gifts',
      [ExpenseCategory.OTHER]: 'Other',
    }
    return labels[category]
  },

  getAllTripCategories: () =>
    Object.values(TripCategory).map((category) => ({
      value: category,
      label: enumUtils.getTripCategoryLabel(category),
    })),

  getAllExpenseCategories: () =>
    Object.values(ExpenseCategory).map((category) => ({
      value: category,
      label: enumUtils.getExpenseCategoryLabel(category),
    })),

  getAllParticipantRoles: () =>
    Object.values(ParticipantRole).map((role) => ({
      value: role,
      label: enumUtils.getParticipantRoleLabel(role),
    })),

  getAllActivityCategories: () =>
    Object.values(ActivityCategory).map((category) => ({
      value: category,
      label: enumUtils.getActivityCategoryLabel(category),
    })),
}

export const participantApi = {
  getAll: async (parameters?: {
    skip?: number
    take?: number
    orderBy?: string
    include?: string
  }) => {
    const searchParameters = new URLSearchParams()
    if (parameters?.skip !== undefined)
      {searchParameters.append('skip', parameters.skip.toString())}
    if (parameters?.take !== undefined)
      {searchParameters.append('take', parameters.take.toString())}
    if (parameters?.orderBy) {searchParameters.append('orderBy', parameters.orderBy)}
    if (parameters?.include) {searchParameters.append('include', parameters.include)}

    const queryString = searchParameters.toString()
    return api
      .get(`/participant${queryString ? `?${queryString}` : ''}`)
      .then((res) => res.data)
  },
  getById: async (id: number) =>
    api.get(`/participant/${id}`).then((res) => res.data),
  create: async (data: CreateParticipantDto) =>
    api.post('/participant', data).then((res) => res.data),
  update: async (id: number, data: UpdateParticipantDto) =>
    api.patch(`/participant/${id}`, data).then((res) => res.data),
  delete: async (id: number) =>
    api.delete(`/participant/${id}`).then((res) => res.data),
  getByTrip: async (tripId: number) =>
    api
      .get(`/participant?include=trips`)
      .then((res) =>
        res.data?.filter((p: Participant) =>
          p.trips?.some((trip) => trip.id === tripId),
        ),
      ),
  addToTrip: async (participantId: number, tripId: number) => {
    const participant = await participantApi.getById(participantId)
    const currentTripIds = participant.tripsIds || []
    if (currentTripIds.includes(tripId)) {return participant}

    const newTripIds = [...currentTripIds, tripId]
    return participantApi.update(participantId, { tripsIds: newTripIds })
  },
  removeFromTrip: async (participantId: number, tripId: number) => {
    const participant = await participantApi.getById(participantId)
    const currentTripIds = participant.tripsIds || []
    const newTripIds = currentTripIds.filter((id: number) => id !== tripId)

    return participantApi.update(participantId, { tripsIds: newTripIds })
  },
}

export const tripApi = {
  getAll: async (parameters?: {
    skip?: number
    take?: number
    orderBy?: string
    include?: string
  }) => {
    const searchParameters = new URLSearchParams()
    if (parameters?.skip !== undefined)
      {searchParameters.append('skip', parameters.skip.toString())}
    if (parameters?.take !== undefined)
      {searchParameters.append('take', parameters.take.toString())}
    if (parameters?.orderBy) {searchParameters.append('orderBy', parameters.orderBy)}
    if (parameters?.include) {searchParameters.append('include', parameters.include)}

    const queryString = searchParameters.toString()
    return api
      .get(`/trip${queryString ? `?${queryString}` : ''}`)
      .then((res) => res.data)
  },
  getById: async (id: number) => api.get(`/trip/${id}`).then((res) => res.data),
  create: async (data: CreateTripDto) =>
    api.post('/trip', data).then((res) => res.data),
  update: async (id: number, data: UpdateTripDto) =>
    api.patch(`/trip/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/trip/${id}`).then((res) => res.data),
  getByParticipant: async (participantId: number) => {
    return api.get(`/trip?include=participants`).then((res) => ({
      ...res,
      data: res.data?.filter((t: Trip) =>
        t.participants?.some((participant) => participant.id === participantId),
      ),
    }))
  },
  addParticipant: async (tripId: number, participantId: number) => {
    const trip = await tripApi.getById(tripId)
    const currentparticipantsIds = trip.participantsIds || []
    if (currentparticipantsIds.includes(participantId)) {return trip}

    const newparticipantsIds = [...currentparticipantsIds, participantId]
    return tripApi.update(tripId, { participantsIds: newparticipantsIds })
  },
  removeParticipant: async (tripId: number, participantId: number) => {
    const trip = await tripApi.getById(tripId)
    const currentparticipantsIds = trip.participantsIds || []
    const newparticipantsIds = currentparticipantsIds.filter(
      (id: number) => id !== participantId,
    )

    return tripApi.update(tripId, { participantsIds: newparticipantsIds })
  },
}

export const expenseApi = {
  getAll: async (parameters?: { skip?: number; take?: number; orderBy?: string }) => {
    const searchParameters = new URLSearchParams()
    if (parameters?.skip !== undefined)
      {searchParameters.append('skip', parameters.skip.toString())}
    if (parameters?.take !== undefined)
      {searchParameters.append('take', parameters.take.toString())}
    if (parameters?.orderBy) {searchParameters.append('orderBy', parameters.orderBy)}

    const queryString = searchParameters.toString()
    return api
      .get(`/expense${queryString ? `?${queryString}` : ''}`)
      .then((res) => res.data)
  },
  getById: async (id: number) => api.get(`/expense/${id}`).then((res) => res.data),
  create: async (data: CreateExpenseDto) =>
    api.post('/expense', data).then((res) => res.data),
  update: async (id: number, data: UpdateExpenseDto) =>
    api.patch(`/expense/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/expense/${id}`).then((res) => res.data),
  getByParticipant: async (participantId: number) => {
    return api.get(`/expense`).then((res) => ({
      ...res,
      data: res.data?.filter((e: Expense) => e.participantId === participantId),
    }))
  },
  getByTrip: async (tripId: number) =>
    api.get(`/expense`).then((res) => ({
      ...res,
      data: res.data?.filter((e: Expense) => e.tripId === tripId),
    })),
}

export const activityApi = {
  getAll: async (parameters?: { skip?: number; take?: number; orderBy?: string }) => {
    const searchParameters = new URLSearchParams()
    if (parameters?.skip !== undefined)
      {searchParameters.append('skip', parameters.skip.toString())}
    if (parameters?.take !== undefined)
      {searchParameters.append('take', parameters.take.toString())}
    if (parameters?.orderBy) {searchParameters.append('orderBy', parameters.orderBy)}

    const queryString = searchParameters.toString()
    return api
      .get(`/activity${queryString ? `?${queryString}` : ''}`)
      .then((res) => res.data)
  },
  getById: async (id: number) => api.get(`/activity/${id}`).then((res) => res.data),
  create: async (data: CreateActivityDto) =>
    api.post('/activity', data).then((res) => res.data),
  update: async (id: number, data: UpdateActivityDto) =>
    api.patch(`/activity/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/activity/${id}`).then((res) => res.data),
}

export const authApi = {
  login: async (data: LoginDto): Promise<AuthResponseDto> =>
    api.post('/auth/login', data).then((res) => res.data),
  register: async (data: RegisterDto): Promise<{ message: string }> =>
    api.post('/auth/register', data).then((res) => res.data),
  refresh: async (refreshToken: string): Promise<AuthResponseDto> =>
    api.post('/auth/refresh', { refreshToken }).then((res) => res.data),
  logout: async () => api.post('/auth/logout').then((res) => res.data),
  verifyEmail: async (token: string) =>
    api.post('/auth/verify-email', { token }).then((res) => res.data),
  resendVerification: async (email: string) =>
    api.post('/auth/resend-verification', { email }).then((res) => res.data),
  forgotPassword: async (email: string) =>
    api.post('/auth/forgot-password', { email }).then((res) => res.data),
  resetPassword: async (token: string, password: string) =>
    api
      .post('/auth/reset-password', { token, password })
      .then((res) => res.data),
}

export const userApi = {
  getMe: async () => api.get('/users/me').then((res) => res.data),
  getAll: async () => api.get('/users').then((res) => res.data),
  getByEmail: async (email: string) =>
    api.get(`/users/${encodeURIComponent(email)}`).then((res) => res.data),
  update: async (email: string, data: UpdateUserDto) =>
    api
      .patch(`/users/${encodeURIComponent(email)}`, data)
      .then((res) => res.data),
  archive: async (email: string) =>
    api
      .patch(`/users/${encodeURIComponent(email)}/archive`)
      .then((res) => res.data),
  dearchive: async (email: string) =>
    api
      .patch(`/users/${encodeURIComponent(email)}/dearchive`)
      .then((res) => res.data),
  delete: async (email: string) =>
    api.delete(`/users/${encodeURIComponent(email)}`).then((res) => res.data),
}

export interface NotificationSettings {
  notifyNewExpenses: boolean
  notifySettlement: boolean
  notifyInvitations: boolean
}

export const notificationApi = {
  get: async (): Promise<NotificationSettings> =>
    api.get('/users/me/notifications').then((res) => res.data),
  update: async (
    data: Partial<NotificationSettings>,
  ): Promise<NotificationSettings> =>
    api.patch('/users/me/notifications', data).then((res) => res.data),
}

export interface InvitationPreview {
  trip: {
    id: number
    title: string
    destination?: string | null
    startDate?: string | null
    endDate?: string | null
  } | null
  role: string
  expiresAt: string
}

export const invitationApi = {
  preview: async (token: string): Promise<InvitationPreview> =>
    api.get(`/invitations/${token}`).then((res) => res.data),
  accept: async (token: string): Promise<{ tripId: number }> =>
    api.post(`/invitations/${token}/accept`).then((res) => res.data),
  decline: async (token: string): Promise<{ message: string }> =>
    api.post(`/invitations/${token}/decline`).then((res) => res.data),
  create: async (
    tripId: number,
    data: { role?: string; expiresInDays?: number } = {},
  ): Promise<{ link: string; expiresAt: string }> =>
    api.post(`/trip/${tripId}/invitations`, data).then((res) => res.data),
}

export interface TripSummary {
  tripId: number
  tripTitle: string
  totalExpenses: number
  expensesByCurrency: Record<string, number>
  participantExpenses: {
    participantId: number
    name: string
      email: string
    totalSpent: number
    expenseCount: number
  }[]
  paymentSummary: { from: string; to: string; amount: number }[]
}

export const summaryApi = {
  get: async (tripId: number): Promise<TripSummary> =>
    api.get(`/summary/trip/${tripId}`).then((res) => res.data),
  exportUrl: (tripId: number) =>
    `${API_BASE_URL}/summary/trip/${tripId}/export`,
}

export interface CurrencyRatesStatus {
  updatedAt: string | null
  stale: boolean
  staleAfterHours: number
  source: string | null
}

export const currencyApi = {
  getStatus: async (): Promise<CurrencyRatesStatus> =>
    api.get('/currencies/status').then((res) => res.data),
}

export const databaseApi = {
  getStats: async () => api.get('/database/stats').then((res) => res.data),
  clearAllData: async () => api.post('/database/clear').then((res) => res.data),
}

export interface Note {
  id: number
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface CreateNoteDto {
  title: string
  content: string
}

export type UpdateNoteDto = Partial<CreateNoteDto>

export const noteApi = {
  getAll: async () => api.get('/note').then((res) => res.data),
  getById: async (id: number) => api.get(`/note/${id}`).then((res) => res.data),
  create: async (data: CreateNoteDto) =>
    api.post('/note', data).then((res) => res.data),
  update: async (id: number, data: UpdateNoteDto) =>
    api.patch(`/note/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/note/${id}`).then((res) => res.data),
}

export interface News {
  id: number
  title: string
  content: string
  publishedAt: string
  createdAt: string
  updatedAt: string
}

export interface CreateNewsDto {
  title: string
  content: string
  publishedAt?: string
}

export type UpdateNewsDto = Partial<CreateNewsDto>

export const newsApi = {
  getAll: async () => api.get('/news').then((res) => res.data),
  getById: async (id: number) => api.get(`/news/${id}`).then((res) => res.data),
  create: async (data: CreateNewsDto) =>
    api.post('/news', data).then((res) => res.data),
  update: async (id: number, data: UpdateNewsDto) =>
    api.patch(`/news/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/news/${id}`).then((res) => res.data),
}

export interface CalendarEvent {
  id: number
  title: string
  description?: string
  startDate: string
  endDate: string
  createdAt: string
  updatedAt: string
}

export interface CreateCalendarEventDto {
  title: string
  description?: string
  startDate: string
  endDate: string
}

export type UpdateCalendarEventDto = Partial<CreateCalendarEventDto>

export const calendarApi = {
  getAll: async () => api.get('/calendar').then((res) => res.data),
  getById: async (id: number) => api.get(`/calendar/${id}`).then((res) => res.data),
  create: async (data: CreateCalendarEventDto) =>
    api.post('/calendar', data).then((res) => res.data),
  update: async (id: number, data: UpdateCalendarEventDto) =>
    api.patch(`/calendar/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/calendar/${id}`).then((res) => res.data),
}

export interface MapLocation {
  id: number
  name: string
  latitude: number
  longitude: number
  description?: string
  createdAt: string
  updatedAt: string
}

export interface CreateMapLocationDto {
  name: string
  latitude: number
  longitude: number
  description?: string
}

export type UpdateMapLocationDto = Partial<CreateMapLocationDto>

export const mapApi = {
  getAll: async () => api.get('/map').then((res) => res.data),
  getById: async (id: number) => api.get(`/map/${id}`).then((res) => res.data),
  create: async (data: CreateMapLocationDto) =>
    api.post('/map', data).then((res) => res.data),
  update: async (id: number, data: UpdateMapLocationDto) =>
    api.patch(`/map/${id}`, data).then((res) => res.data),
  delete: async (id: number) => api.delete(`/map/${id}`).then((res) => res.data),
}

export interface Recommendation {
  id: number
  type: string
  name: string
  description?: string
  createdAt: string
  updatedAt: string
}

export interface CreateRecommendationDto {
  type: string
  name: string
  description?: string
}

export type UpdateRecommendationDto = Partial<CreateRecommendationDto>

export interface SuggestionDto {
  type: string
  name: string
  description: string
}

export const recommendationApi = {
  getAll: async () => api.get('/recommendation').then((res) => res.data),
  suggest: async (tripId: number, type: string): Promise<SuggestionDto[]> =>
    api.post('/recommendation/suggest', { tripId, type }).then((res) => res.data),
  getById: async (id: number) =>
    api.get(`/recommendation/${id}`).then((res) => res.data),
  create: async (data: CreateRecommendationDto) =>
    api.post('/recommendation', data).then((res) => res.data),
  update: async (id: number, data: UpdateRecommendationDto) =>
    api.patch(`/recommendation/${id}`, data).then((res) => res.data),
  delete: async (id: number) =>
    api.delete(`/recommendation/${id}`).then((res) => res.data),
}

export const tokenManager = {
  removeLegacyTokens: () => {
    if (typeof window === 'undefined') {return}
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    delete api.defaults.headers.common.Authorization
  },
}

tokenManager.removeLegacyTokens()

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status: number | undefined = error.response?.status
    const config = error.config as
      | (Record<string, unknown> & { _retry?: boolean; url?: string })
      | undefined
    const url = typeof config?.url === 'string' ? config.url : ''

    if (
      status === 401 &&
      config !== undefined &&
      config._retry !== true &&
      !url.includes('/auth/')
    ) {
      config._retry = true
      try {
        await api.post('/auth/refresh', {})
        return await api.request(config)
      } catch {
      }
    }

    console.error('API Error:', error.response?.data || error.message)

    if (
      status === 401 &&
      !url.includes('/users/me') &&
      !url.includes('/auth/')
    ) {
      const publicPaths = ['/', '/privacy', '/terms', '/cookies']
      if (
        typeof window !== 'undefined' &&
        !publicPaths.includes(window.location.pathname) &&
        !window.location.pathname.startsWith('/auth/')
      ) {
        window.location.href = '/auth/login'
      }
    } else if (status === 403) {
      console.error('Access forbidden - insufficient permissions')
    } else if (status === 404) {
      console.error('Resource not found')
    } else if (status !== undefined && status >= 500) {
      console.error('Server error - please try again later')
    }

    throw error
  },
)
