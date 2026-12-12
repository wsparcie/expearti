import { useState } from 'react'
import { useRouter } from 'next/router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  expenseApi,
  tripApi,
  participantApi,
  currencyApi,
  
  
  
  
  
  ExpenseCategory,
  enumUtils
} from '@/lib/api'
import type {Expense, CreateExpenseDto, UpdateExpenseDto, Trip, Participant} from '@/lib/api';
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Plus, Edit, Trash2, Receipt, Loader2, X } from 'lucide-react'
import { formatDate, formatCurrency, newIdempotencyKey } from '@/lib/utils'

function errorMessage(error: unknown): string {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message
  if (Array.isArray(message)) {return message.join(', ')}
  return message ?? 'The expense could not be saved. Try again later.'
}

const CURRENCIES = ['PLN', 'EUR', 'USD', 'GBP', 'CHF', 'CZK', 'SEK', 'NOK', 'DKK', 'HUF', 'RON', 'JPY', 'CAD', 'AUD']

export default function ExpensesPage() {
  const router = useRouter()
  const { trip: tripIdParameter } = router.query

  const [isCreating, setIsCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState<string>(newIdempotencyKey)
  const [formData, setFormData] = useState<CreateExpenseDto>({
    title: '',
    amount: 0,
    category: ExpenseCategory.OTHER,
    currency: 'PLN',
    quantity: 1,
    recipientName: '',
    recipientIban: '',
    note: '',
    tripId: tripIdParameter ? Number(tripIdParameter) : undefined,
    participantId: undefined,
  })

  const { data: ratesStatus } = useQuery({
    queryKey: ['currency-status'],
    queryFn: async () => currencyApi.getStatus(),
  })

  const queryClient = useQueryClient()

  const { data: expenses, isLoading } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => expenseApi.getAll(),
  })

  const { data: trips } = useQuery({
    queryKey: ['trips'],
    queryFn: async () => tripApi.getAll(),
    enabled: isCreating || editingId !== null,
  })

  const { data: participants } = useQuery({
    queryKey: ['participants'],
    queryFn: async () => participantApi.getAll(),
    enabled: isCreating || editingId !== null,
  })

  const expensesData: Expense[] = Array.isArray(expenses) ? expenses : []
  const tripsData: Trip[] = Array.isArray(trips) ? trips : []
  const participantsData: Participant[] = Array.isArray(participants)
    ? participants
    : []

  const createMutation = useMutation({
    mutationFn: async (data: CreateExpenseDto) => expenseApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] })
      setIsCreating(false)
      resetForm()
    },
    onError: (error) => {
      console.error('Failed to create expense:', error)
      setFormError(errorMessage(error))
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: UpdateExpenseDto }) =>
      expenseApi.update(id, {
        ...data,
        updatedAt: new Date().toISOString(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] })
      setEditingId(null)
      resetForm()
    },
    onError: (error) => {
      console.error('Failed to update expense:', error)
      setFormError(errorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: expenseApi.delete,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] })
    },
    onError: (error) => {
      console.error('Failed to delete expense:', error)
    },
  })

  const resetForm = () => {
    setFormError(null)
    setIdempotencyKey(newIdempotencyKey())
    setFormData({
      title: '',
      amount: 0,
      category: ExpenseCategory.OTHER,
      currency: 'PLN',
      quantity: 1,
      recipientName: '',
      recipientIban: '',
      note: '',
      tripId: tripIdParameter ? Number(tripIdParameter) : undefined,
      participantId: undefined,
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.title.trim() || (formData.amount || 0) <= 0) {
      return
    }
    if (!formData.tripId) {
      setFormError('Choose the trip this expense belongs to.')
      return
    }
    setFormError(null)

    const submitData = {
      ...formData,
      title: formData.title.trim(),
      recipientName: formData.recipientName?.trim() || '',
      recipientIban: formData.recipientIban?.trim() || '',
      note: formData.note?.trim() || '',
      tripId: formData.tripId || undefined,
      participantId: formData.participantId || undefined,
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: submitData })
    } else {
      createMutation.mutate({ ...submitData, idempotencyKey })
    }
  }

  const startEdit = (expense: Expense) => {
    setEditingId(expense.id)
    setFormData({
      title: expense.title,
      amount: expense.amount,
      category: expense.category,
      currency: expense.currency,
      quantity: expense.quantity || 1,
      recipientName: expense.recipientName || '',
      recipientIban: expense.recipientIban || '',
      note: expense.note || '',
      tripId: expense.tripId || undefined,
      participantId: expense.participantId || undefined,
    })
    setIsCreating(false)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setIsCreating(false)
    resetForm()
  }

  const getDisplayName = (
    expense: Expense
  ): { tripName?: string; participantName?: string } => {
    let tripName
    let participantName

    if (expense.tripId) {
      const trip = tripsData.find((t) => t.id === expense.tripId)
      tripName = trip?.title
    }

    if (expense.participantId) {
      const participant = participantsData.find(
        (p) => p.id === expense.participantId
      )
      participantName = participant
        ? participant.name
        : undefined
    }

    return { tripName, participantName }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Receipt size={32} />
            Expenses
          </h1>
          <p className="text-muted-foreground">
            Track and manage your travel expenses
          </p>
        </div>
        <Button
          onClick={() => { setIsCreating(true); }}
          disabled={isCreating || editingId !== null}
        >
          <Plus size={16} className="mr-2" />
          Add Expense
        </Button>
      </div>

      {ratesStatus ? <div
          className={`rounded-md border px-3 py-2 text-sm ${
            ratesStatus.stale
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-gray-200 bg-gray-50 text-gray-600'
          }`}
        >
          {ratesStatus.updatedAt === null
            ? 'Exchange rates are not available yet'
            : `Exchange rates from ${formatDate(ratesStatus.updatedAt)}${
                ratesStatus.stale ? ', may be out of date' : ''
              }`}
        </div> : null}

      {(isCreating || editingId !== null) ? <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              {editingId ? 'Edit Expense' : 'Create New Expense'}
              <Button aria-label="Close" variant="ghost" size="sm" onClick={cancelEdit}>
                <X className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Title *
                  </label>
                  <Input
                    value={formData.title}
                    onChange={(e) =>
                      { setFormData({ ...formData, title: e.target.value }); }
                    }
                    placeholder="Expense description"
                    required
                    maxLength={255}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        category: e.target.value as ExpenseCategory,
                      }); }
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    required
                  >
                    {enumUtils.getAllExpenseCategories().map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Amount *
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.amount || ''}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        amount: e.target.value ? Number(e.target.value) : 0,
                      }); }
                    }
                    placeholder="0.00"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Currency
                  </label>
                  <select
                    value={formData.currency}
                    onChange={(e) =>
                      { setFormData({ ...formData, currency: e.target.value }); }
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    {(CURRENCIES.includes(formData.currency)
                      ? CURRENCIES
                      : [formData.currency, ...CURRENCIES]
                    ).map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Quantity
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.quantity || 1}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        quantity: e.target.value ? Number.parseInt(e.target.value) : 1,
                      }); }
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Recipient Name
                  </label>
                  <Input
                    value={formData.recipientName || ''}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        recipientName: e.target.value,
                      }); }
                    }
                    placeholder="Who received the payment"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Recipient IBAN
                  </label>
                  <Input
                    value={formData.recipientIban || ''}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        recipientIban: e.target.value,
                      }); }
                    }
                    placeholder="Bank account number"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Trip</label>
                  <select
                    value={formData.tripId || ''}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        tripId: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      }); }
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    required
                  >
                    <option value="">Select a trip</option>
                    {tripsData.map((trip) => (
                      <option key={trip.id} value={trip.id}>
                        {trip.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Participant
                  </label>
                  <select
                    value={formData.participantId || ''}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        participantId: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      }); }
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    <option value="">Select a participant</option>
                    {participantsData.map((participant) => (
                      <option key={participant.id} value={participant.id}>
                        {participant.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  value={formData.note || ''}
                  onChange={(e) =>
                    { setFormData({ ...formData, note: e.target.value }); }
                  }
                  placeholder="Additional details (do not enter personal data)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  rows={3}
                />
              </div>

              {formError ? (
                <p role="alert" className="text-sm text-red-600">
                  {formError}
                </p>
              ) : null}

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={
                    createMutation.isPending ||
                    updateMutation.isPending ||
                    !formData.title.trim() ||
                    (formData.amount || 0) <= 0
                  }
                >
                  {createMutation.isPending || updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      {editingId ? 'Updating...' : 'Creating...'}
                    </>
                  ) : editingId ? (
                    'Update'
                  ) : (
                    'Create'
                  )}
                </Button>
                <Button type="button" variant="outline" onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card> : null}

      {expensesData.length === 0 && !isCreating && (
        <Card>
          <CardContent className="text-center py-8">
            <Receipt className="h-16 w-16 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No expenses yet
            </h3>
            <p className="text-gray-600 mb-4">
              Start tracking your travel expenses
            </p>
            <Button onClick={() => { setIsCreating(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Expense
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {expensesData.map((expense) => {
          const { tripName, participantName } = getDisplayName(expense)

          return (
            <Card
              key={expense.id}
              className="hover:shadow-md transition-shadow"
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold truncate">
                      {expense.title}
                    </div>
                    <div className="text-lg font-bold text-green-600 mt-1">
                      {formatCurrency(expense.amount, expense.currency)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button aria-label="Edit expense"
                      size="sm"
                      variant="outline"
                      onClick={() => { startEdit(expense); }}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button aria-label="Delete expense"
                      size="sm"
                      variant="outline"
                      onClick={() => { deleteMutation.mutate(expense.id); }}
                      disabled={deleteMutation.isPending}
                    >
                      {deleteMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="inline-block px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                    {enumUtils.getExpenseCategoryLabel(expense.category)}
                  </div>

                  {expense.quantity && expense.quantity > 1 ? <div className="flex justify-between">
                      <span>Quantity:</span>
                      <span className="font-medium">{expense.quantity}</span>
                    </div> : null}

                  {expense.recipientName ? <div className="flex justify-between">
                      <span>Recipient:</span>
                      <span className="font-medium truncate ml-2 max-w-[120px]">
                        {expense.recipientName}
                      </span>
                    </div> : null}

                  {tripName ? <div className="flex justify-between">
                      <span>Trip:</span>
                      <span className="font-medium truncate ml-2 max-w-[120px]">
                        {tripName}
                      </span>
                    </div> : null}

                  {participantName ? <div className="flex justify-between">
                      <span>Participant:</span>
                      <span className="font-medium truncate ml-2 max-w-[120px]">
                        {participantName}
                      </span>
                    </div> : null}

                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span className="font-medium">
                      {formatDate(expense.createdAt)}
                    </span>
                  </div>

                  {expense.note ? <div className="pt-2 border-t border-gray-200">
                      <p className="text-sm italic text-gray-600">
                        &quot;{expense.note}&quot;
                      </p>
                    </div> : null}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
