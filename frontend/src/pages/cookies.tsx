import Link from 'next/link'

export default function CookiePolicy() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/" className="text-sm text-indigo-600 hover:text-indigo-500">
        ← Back
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-gray-900">Cookie Policy</h1>
      <p className="mt-2 text-sm text-gray-500">
        Expearti uses only strictly necessary cookies to keep you signed in.
      </p>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="border-b text-gray-500">
              <th className="py-2 pr-4">Cookie</th>
              <th className="py-2 pr-4">Purpose</th>
              <th className="py-2 pr-4">Lifetime</th>
            </tr>
          </thead>
          <tbody className="text-gray-700">
            <tr className="border-b">
              <td className="py-2 pr-4">
                <code>access_token</code>
              </td>
              <td className="py-2 pr-4">
                Keeps you signed in (HttpOnly, SameSite=Lax)
              </td>
              <td className="py-2 pr-4">15 minutes</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 pr-4">
                <code>refresh_token</code>
              </td>
              <td className="py-2 pr-4">
                Renews your session (HttpOnly, SameSite=Lax)
              </td>
              <td className="py-2 pr-4">7 days</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-8 text-sm leading-6 text-gray-700">
        We do not use analytics or advertising cookies. These cookies are
        required for the service to work; signing out clears them. You can also
        remove them from your browser settings, but you will be signed out.
      </p>

      <p className="mt-4 text-sm leading-6 text-gray-700">
        Besides cookies, your browser&apos;s local storage holds your interface
        and notification preferences (<code>user_settings</code>). It contains
        no tracking data and can be cleared in your browser settings.
      </p>
    </div>
  )
}
