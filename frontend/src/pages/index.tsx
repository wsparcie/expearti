import Link from 'next/link'
import {
  Wallet,
  ArrowLeftRight,
  Users,
  FileSpreadsheet,
  Bell,
  CalendarDays,
} from 'lucide-react'

const features = [
  {
    icon: Wallet,
    title: 'Any currency',
    description:
      'Add expenses in zloty, euro, dollars and more. Expearti stores the rate from the day you paid.',
  },
  {
    icon: ArrowLeftRight,
    title: 'Who owes whom',
    description:
      'Automatic settlements with the minimum number of transfers, so everyone can square up fast.',
  },
  {
    icon: Users,
    title: 'Easy invites',
    description:
      'Bring the whole group in with an invite link or email, so there is no retyping retyping names and emails.',
  },
  {
    icon: FileSpreadsheet,
    title: 'CSV export',
    description:
      'Download per-person totals and the settlement plan for your records or spreadsheet.',
  },
  {
    icon: CalendarDays,
    title: 'Plans and activities',
    description:
      'Keep the itinerary and day-by-day activities next to the budget for the same trip.',
  },
  {
    icon: Bell,
    title: 'Notifications',
    description:
      'Email summaries when a trip is closed, with per-user settings and one-click unsubscribe.',
  },
]

export default function LandingPage() {
  return (
    <div className="bg-white">
      <section className="bg-gradient-to-br from-indigo-600 to-blue-500 text-white">
        <div className="mx-auto max-w-5xl px-6 py-24 text-center">
          <span className="inline-block rounded-full bg-white/15 px-4 py-1 text-sm font-medium">
            Trips · Expenses · Settlements
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Split trip costs without the spreadsheet headaches
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-indigo-50">
            Expearti (Budżetownik) keeps every trip&apos;s expenses in one place
            (in any currency) and tells you exactly who owes whom when it&apos;s
            time to settle up.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/auth/register"
              className="rounded-lg bg-white px-6 py-3 text-sm font-semibold text-indigo-700 shadow hover:bg-indigo-50"
            >
              Create a free account
            </Link>
            <Link
              href="/auth/login"
              className="rounded-lg border border-white/60 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-20">
        <h2 className="text-center text-2xl font-bold text-gray-900">
          Everything a group trip needs
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-gray-600">
          Plan the trip, track the spending, and settle up fairly.
        </p>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-gray-200 p-6 transition-shadow hover:shadow-md"
              >
                <Icon className="h-8 w-8 text-indigo-600" />
                <h3 className="mt-4 font-semibold text-gray-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-gray-600">
                  {feature.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="bg-gray-50">
        <div className="mx-auto max-w-3xl px-6 py-16 text-center">
          <h2 className="text-2xl font-bold text-gray-900">
            Ready for the next trip?
          </h2>
          <p className="mt-2 text-gray-600">
            Create an account, add a trip, and invite your travel companions.
          </p>
          <Link
            href="/auth/register"
            className="mt-6 inline-block rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Get started
          </Link>
        </div>
      </section>
    </div>
  )
}
