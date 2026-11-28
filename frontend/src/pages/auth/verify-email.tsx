import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { CheckCircle, AlertCircle } from 'lucide-react'
import { authApi } from '../../lib/api'

type State = 'loading' | 'ok' | 'error'

export default function VerifyEmail() {
  const router = useRouter()
  const [state, setState] = useState<State>('loading')

  useEffect(() => {
    const token = router.query.token
    if (typeof token !== 'string' || token === '') {
      return
    }
    let cancelled = false
    authApi
      .verifyEmail(token)
      .then(() => {
        if (!cancelled) {setState('ok')}
      })
      .catch(() => {
        if (!cancelled) {setState('error')}
      })
    return () => {
      cancelled = true
    }
  }, [router.query.token])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md w-full p-8">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center space-y-4">
          {state === 'loading' && (
            <div className="flex flex-col items-center space-y-3">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
              <p className="text-gray-600">Verifying your email...</p>
            </div>
          )}
          {state === 'ok' && (
            <>
              <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
              <h2 className="text-2xl font-bold text-gray-900">
                Email verified
              </h2>
              <p className="text-sm text-gray-600">
                Your email address has been confirmed.
              </p>
            </>
          )}
          {state === 'error' && (
            <>
              <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
              <h2 className="text-2xl font-bold text-gray-900">
                Invalid or expired link
              </h2>
              <p className="text-sm text-gray-600">
                Request a new verification email after signing in.
              </p>
            </>
          )}
          <div className="pt-2">
            <Link
              href="/auth/login"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              Go to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
