import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import {
  participantApi,
  
  
  
  ParticipantRole,
  enumUtils
} from '@/lib/api'
import type {Participant, CreateParticipantDto, UpdateParticipantDto} from '@/lib/api';
import { Edit2, Trash2, Plus, User, X } from 'lucide-react'

export default function ParticipantsPage() {
  const [isCreating, setIsCreating] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<CreateParticipantDto>({
    name: '',
    role: ParticipantRole.PARTICIPANT,
    note: '',
  })

  const queryClient = useQueryClient()

  const { data: participants, isLoading } = useQuery({
    queryKey: ['participants'],
    queryFn: async () => participantApi.getAll(),
  })

  const createMutation = useMutation({
    mutationFn: async (data: CreateParticipantDto) => participantApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['participants'] })
      setIsCreating(false)
      resetForm()
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: UpdateParticipantDto }) =>
      participantApi.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['participants'] })
      setEditingId(null)
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: participantApi.delete,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['participants'] })
    },
  })

  const resetForm = () => {
    setFormData({
      name: '',
        role: ParticipantRole.PARTICIPANT,
      note: '',
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        data: {
          ...formData,
          updatedAt: new Date().toISOString(),
        },
      })
    } else {
      createMutation.mutate(formData)
    }
  }

  const startEdit = (participant: Participant) => {
    setEditingId(participant.id)
    setFormData({
      name: participant.name,
      role: participant.role,
      note: participant.note || '',
    })
    setIsCreating(false)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setIsCreating(false)
    resetForm()
  }

  if (isLoading) {
    return <div>Loading...</div>
  }

  const participantsData: Participant[] = Array.isArray(participants)
    ? participants
    : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Participants</h1>
        <Button
          onClick={() => { setIsCreating(true); }}
          disabled={isCreating || editingId !== null}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Participant
        </Button>
      </div>

      {(isCreating || editingId !== null) ? <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              {editingId ? 'Edit Participant' : 'Create New Participant'}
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
                    Display name *
                  </label>
                  <Input
                    value={formData.name}
                    onChange={(e) =>
                      { setFormData({ ...formData, name: e.target.value }); }
                    }
                    placeholder="Nickname"
                    required
                    maxLength={100}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Role *
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      { setFormData({
                        ...formData,
                        role: e.target.value as ParticipantRole,
                      }); }
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    required
                  >
                    {enumUtils.getAllParticipantRoles().map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  value={formData.note}
                  onChange={(e) =>
                    { setFormData({ ...formData, note: e.target.value }); }
                  }
                  placeholder="Additional notes (do not enter personal data)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={
                    createMutation.isPending || updateMutation.isPending
                  }
                >
                  {editingId ? 'Update' : 'Create'}
                </Button>
                <Button type="button" variant="outline" onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card> : null}

      {participantsData.length === 0 && !isCreating && (
        <Card>
          <CardContent className="text-center py-8">
            <User className="h-16 w-16 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No participants yet
            </h3>
            <p className="text-gray-600 mb-4">
              Get started by adding your first participant
            </p>
            <Button onClick={() => { setIsCreating(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Participant
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {participantsData.map((participant) => (
          <Card
            key={participant.id}
            className="hover:shadow-md transition-shadow"
          >
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">
                    {participant.name}
                  </div>
                  <div className="text-sm text-gray-500">
                    {enumUtils.getParticipantRoleLabel(participant.role)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button aria-label="Edit participant"
                    size="sm"
                    variant="outline"
                    onClick={() => { startEdit(participant); }}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button aria-label="Delete participant"
                    size="sm"
                    variant="outline"
                    onClick={() => { deleteMutation.mutate(participant.id); }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                {participant.note ? <div>
                    <span className="font-medium">Notes:</span>
                    <p className="text-gray-600 mt-1">{participant.note}</p>
                  </div> : null}
              </div>
              <div className="mt-4 pt-4 border-t">
                <Link href={`/participants/${participant.id}`}>
                  <Button variant="outline" size="sm" className="w-full">
                    View Details
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
