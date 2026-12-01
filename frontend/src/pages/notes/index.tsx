import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { noteApi   } from '@/lib/api'
import type {Note, CreateNoteDto} from '@/lib/api';
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Plus, Edit, Trash2, NotebookText } from 'lucide-react'
import { formatDate } from '@/lib/utils'

export default function NotesPage() {
  const [isCreating, setIsCreating] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<CreateNoteDto>({
    title: '',
    content: '',
  })

  const queryClient = useQueryClient()

  const { data: notes, isLoading } = useQuery({
    queryKey: ['notes'],
    queryFn: async () => noteApi.getAll(),
    select: (response) => {
      if (Array.isArray(response)) {return response}
      if (response?.data && Array.isArray(response.data)) {return response.data}
      return []
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: CreateNoteDto) => noteApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notes'] })
      setIsCreating(false)
      resetForm()
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: CreateNoteDto }) =>
      noteApi.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notes'] })
      setEditingId(null)
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: noteApi.delete,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notes'] })
    },
  })

  const resetForm = () => {
    setFormData({ title: '', content: '' })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData })
    } else {
      createMutation.mutate(formData)
    }
  }

  const startEdit = (note: Note) => {
    setEditingId(note.id)
    setFormData({ title: note.title, content: note.content })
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

  const notesData = notes || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <NotebookText size={32} />
            Notes
          </h1>
          <p className="text-muted-foreground">View and manage your notes</p>
        </div>
        <Button
          onClick={() => { setIsCreating(true); }}
          disabled={isCreating || editingId !== null}
        >
          <Plus size={16} className="mr-2" />
          Add Note
        </Button>
      </div>

      {(isCreating || editingId !== null) ? <Card>
          <CardHeader>
            <CardTitle>{editingId ? 'Edit Note' : 'Create New Note'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="title"
                  className="block text-sm font-medium mb-1"
                >
                  Title
                </label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) =>
                    { setFormData({ ...formData, title: e.target.value }); }
                  }
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="content"
                  className="block text-sm font-medium mb-1"
                >
                  Content
                </label>
                <textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) =>
                    { setFormData({ ...formData, content: e.target.value }); }
                  }
                  rows={6}
                  required
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={
                    createMutation.isPending || updateMutation.isPending
                  }
                >
                  {editingId ? 'Update Note' : 'Create Note'}
                </Button>
                <Button type="button" variant="outline" onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card> : null}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {notesData.map((note: Note) => (
          <Card key={note.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <CardTitle className="text-base">{note.title}</CardTitle>
                <div className="flex gap-1 ml-2 shrink-0">
                  <Button aria-label="Edit note"
                    variant="outline"
                    size="sm"
                    onClick={() => { startEdit(note); }}
                    disabled={editingId !== null || isCreating}
                  >
                    <Edit size={14} />
                  </Button>
                  <Button aria-label="Delete note"
                    variant="outline"
                    size="sm"
                    onClick={() => { deleteMutation.mutate(note.id); }}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">
                {note.content}
              </p>
              <p className="text-xs text-gray-400 mt-3">
                Created: {formatDate(note.createdAt)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {notesData.length === 0 && !isCreating && (
        <div className="text-center py-16 text-gray-500">
          <NotebookText size={48} className="mx-auto mb-4 text-gray-300" />
          <p className="text-lg font-medium">No notes yet</p>
          <p className="text-sm">Create your first note to get started.</p>
        </div>
      )}
    </div>
  )
}
