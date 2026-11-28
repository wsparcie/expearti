import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { participantApi  } from '@/lib/api'
import type {Participant} from '@/lib/api';
import { useAuth } from '@/components/contexts/AuthContext'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { MessageSquare, Search, User, Send, Trash2 } from 'lucide-react'

interface Message {
  id: string
  from: 'me' | 'them'
  text: string
  timestamp: string
}

const STORAGE_KEY = 'expearti_messages'

function loadMessages(participantId: number): Message[] {
  if (typeof window === 'undefined') {return []}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const all: Record<string, Message[]> = raw ? JSON.parse(raw) : {}
    return all[participantId] ?? []
  } catch {
    return []
  }
}

function saveMessages(participantId: number, msgs: Message[]) {
  if (typeof window === 'undefined') {return}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const all: Record<string, Message[]> = raw ? JSON.parse(raw) : {}
    all[participantId] = msgs
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // ignore
  }
}

function getInitials(p: Participant): string {
  return `${p.name.charAt(0)}${p.surname.charAt(0)}`.toUpperCase()
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function MessagesPage() {
  const { isAuthenticated, user } = useAuth()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Participant | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: participants = [], isLoading } = useQuery<Participant[]>({
    queryKey: ['participants'],
    queryFn: async () => participantApi.getAll(),
    enabled: isAuthenticated,
    select: (response) => {
      const list = Array.isArray(response)
        ? response
        : ((response as { data: Participant[] }).data ?? [])
      return list.filter((p) => !p.isArchived)
    },
  })

  // Load messages when selected participant changes
  useEffect(() => {
    if (selected) {
      setMessages(loadMessages(selected.id))
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [selected?.id])

  // Scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const filtered = participants.filter((p) =>
    `${p.name} ${p.surname}`.toLowerCase().includes(search.toLowerCase()),
  )

  const lastMessageFor = (p: Participant) => {
    const msgs = loadMessages(p.id)
    return msgs.length > 0 ? msgs.at(-1) : null
  }

  const sendMessage = () => {
    if (!selected || !draft.trim()) {return}
    const message: Message = {
      id: `${Date.now()}-${Math.random()}`,
      from: 'me',
      text: draft.trim(),
      timestamp: new Date().toISOString(),
    }
    const updated = [...messages, message]
    setMessages(updated)
    saveMessages(selected.id, updated)
    setDraft('')
  }

  const clearChat = () => {
    if (!selected) {return}
    setMessages([])
    saveMessages(selected.id, [])
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3">
        <MessageSquare className="h-7 w-7 text-indigo-600" />
        <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[600px]">
        {/* Contact list */}
        <Card className="md:col-span-1 flex flex-col overflow-hidden">
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search participants…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); }}
                className="pl-9"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-32 text-gray-400 text-sm">
                Loading…
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-gray-400 text-sm">
                <User className="h-8 w-8 mb-2 text-gray-300" />
                No participants found
              </div>
            ) : (
              filtered.map((p) => {
                const last = lastMessageFor(p)
                return (
                  <button
                    key={p.id}
                    onClick={() => { setSelected(p); }}
                    className={`w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left ${
                      selected?.id === p.id
                        ? 'bg-indigo-50 border-r-2 border-indigo-600'
                        : ''
                    }`}
                  >
                    <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-sm flex items-center justify-center shrink-0">
                      {getInitials(p)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">
                        {p.name} {p.surname}
                      </p>
                      {last ? (
                        <p className="text-xs text-gray-400 truncate">
                          {last.from === 'me' ? 'You: ' : ''}
                          {last.text}
                        </p>
                      ) : (
                        <p className="text-xs text-gray-400 truncate">
                          {p.email ?? p.role}
                        </p>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </Card>

        {/* Chat area */}
        <Card className="md:col-span-2 flex flex-col overflow-hidden">
          {selected ? (
            <>
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b">
                <div className="flex items-center space-x-3">
                  <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-sm flex items-center justify-center">
                    {getInitials(selected)}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">
                      {selected.name} {selected.surname}
                    </p>
                    <p className="text-xs text-gray-500">
                      {selected.email ?? selected.role}
                    </p>
                  </div>
                </div>
                {messages.length > 0 && (
                  <button
                    onClick={clearChat}
                    className="text-gray-400 hover:text-red-500 transition-colors p-1"
                    title="Clear conversation"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Messages area */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-gray-400">
                    <MessageSquare className="h-10 w-10 mb-2 text-gray-200" />
                    <p className="text-sm">No messages yet. Say hello!</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.from === 'me' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[70%] px-4 py-2 rounded-2xl text-sm ${
                          message.from === 'me'
                            ? 'bg-indigo-600 text-white rounded-br-sm'
                            : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                        }`}
                      >
                        <p>{message.text}</p>
                        <p
                          className={`text-[10px] mt-1 ${
                            message.from === 'me'
                              ? 'text-indigo-200'
                              : 'text-gray-400'
                          }`}
                        >
                          {formatTime(message.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="px-4 py-3 border-t flex items-center space-x-2">
                <Input
                  ref={inputRef}
                  placeholder={`Message ${selected.name}…`}
                  value={draft}
                  onChange={(e) => { setDraft(e.target.value); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      sendMessage()
                    }
                  }}
                  className="flex-1"
                />
                <button
                  onClick={sendMessage}
                  disabled={!draft.trim()}
                  className="p-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-400">
              <MessageSquare className="h-14 w-14 mb-4 text-gray-200" />
              <p className="font-medium text-gray-500">
                Select a participant to message
              </p>
              <p className="text-sm mt-1">
                Choose someone from the list on the left.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
