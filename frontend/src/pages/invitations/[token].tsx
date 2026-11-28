import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { AlertCircle, CheckCircle, Users } from 'lucide-react'
import { invitationApi  } from '@/lib/api'
import type {InvitationPreview} from '@/lib/api';
import { useAuth } from '@/components/contexts/AuthContext'
import { Button } from '@/components/ui/button'

export default function InvitationPage() {
  const router = useRouter()
  const token =
    typeof router.query.token === 'string' ? router.query.token : ''

  const { isAuthenticated, loading: authLoading } = useAuth()
  const [preview, setPreview] = useState<InvitationPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (token === '') {return}
    setLoading(true)
    invitationApi
      .preview(token)
      .then((data) => { setPreview(data); })
      .catch(() => { setError('This invitation is invalid, used or has expired.'); })
      .finally(() => { setLoading(false); })
  }, [token])

  const accept = async () => {
    setBusy(true)
    try {
      const result = await invitationApi.accept(token)
      await router.push(`/trips/${result.tripId}`)
    } catch {
      setError('Could not accept this invitation.')
    } finally {
      setBusy(false)
    }
  }

  const decline = async () => {
    setBusy(true)
    try {
      await invitationApi.decline(token)
      await router.push('/dashboard')
    } catch {
      setError('Could not decline this invitation.')
    } finally {
      setBusy(false)
    }
  }

  const loginHref = `/auth/login?redirect=${encodeURIComponent(
    `/invitations/${token}`,
  )}`

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
          </div>
        ) : error === '' ? (
          <div className="space-y-5">
            <div className="text-center">
              <Users className="mx-auto h-12 w-12 text-indigo-500" />
              <h2 className="mt-3 text-2xl font-bold text-gray-900">
                Trip invitation
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                You have been invited to join
              </p>
              <p className="text-lg font-semibold text-gray-900">
                {preview?.trip?.title ?? 'a trip'}
              </p>
              {preview?.trip?.destination != null &&
                preview.trip.destination !== '' && (
                  <p className="text-sm text-gray-500">
                    {preview.trip.destination}
                  </p>
                )}
            </div>

            {!authLoading && !isAuthenticated ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-600 text-center">
                  Sign in (or create an account) to accept this invitation.
                </p>
                <Link href={loginHref}>
                  <Button className="w-full bg-indigo-600 hover:bg-indigo-700">
                    Sign in to accept
                  </Button>
                </Link>
                <Link
                  href={`/auth/register?redirect=${encodeURIComponent(
                    `/invitations/${token}`,
                  )}`}
                  className="block text-center text-sm font-medium text-indigo-600 hover:text-indigo-500"
                >
                  Create an account
                </Link>
              </div>
            ) : (
              <div className="flex gap-3">
                <Button
                  onClick={accept}
                  disabled={busy}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Accept
                </Button>
                <Button
                  onClick={decline}
                  disabled={busy}
                  variant="outline"
                  className="flex-1"
                >
                  Decline
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center space-y-3">
            <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
            <h2 className="text-xl font-bold text-gray-900">
              Invitation unavailable
            </h2>
            <p className="text-sm text-gray-600">{error}</p>
            <Link
              href="/dashboard"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              Go to dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
