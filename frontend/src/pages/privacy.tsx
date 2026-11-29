import type { ReactNode } from 'react'
import Link from 'next/link'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-6 text-gray-700">
        {children}
      </div>
    </section>
  )
}

export default function PrivacyPolicy() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/" className="text-sm text-indigo-600 hover:text-indigo-500">
        ← Back
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-gray-900">Privacy Policy</h1>
      <p className="mt-2 text-sm text-gray-500">
        This is a template. Replace the controller name and contact details
        before running a public deployment.
      </p>

      <Section title="Data controller">
        <p>
          The controller of your personal data is <strong>[Operator name]</strong>
          , contactable at <strong>[privacy@example.com]</strong>.
        </p>
      </Section>

      <Section title="What we process">
        <ul className="list-disc pl-5">
          <li>
            Account data: email address, username, a hashed password, your
            notification settings and an optional note.
          </li>
          <li>
            Participant entries on a trip: only a display name (a nickname is
            enough; use no real names) and a role. We do not collect surnames,
            email addresses, phone numbers, sex, age or dates of birth for
            participants. Please do not put personal data in notes or other
            free-text fields.
          </li>
          <li>Trip data: trips, activities, expenses and payments.</li>
          <li>
            Transactional emails sent to registered accounts only (verification,
            password reset, expense and settlement notifications). Trip invites
            are shared as a link by the trip owner and are never emailed by us.
          </li>
        </ul>
      </Section>

      <Section title="Why we process it">
        <ul className="list-disc pl-5">
          <li>To provide the trip budget and settlement service you request.</li>
          <li>To authenticate you and keep your session secure.</li>
          <li>To send transactional emails you trigger (verification, password reset, notifications).</li>
        </ul>
      </Section>

      <Section title="Cookies">
        <p>
          We use two strictly necessary, HttpOnly cookies to keep you signed in
          (see the Cookie Policy). We do not use analytics or advertising
          cookies.
        </p>
      </Section>

      <Section title="Sharing">
        <p>
          We do not sell personal data. We share it only with infrastructure and
          email providers that operate the service on our behalf.
        </p>
      </Section>

      <Section title="Retention">
        <p>
          Account data is kept until you delete your account. Deleting your
          account removes your login and anonymises your linked participant (so
          shared trips stay consistent for other members); this is irreversible.
          Backups are kept for a limited period and then rotated out.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          You can export your data from your profile (or{' '}
          <code>GET /users/me/export</code>), delete your account (or{' '}
          <code>DELETE /users/me</code>), and ask for rectification. For any
          request, contact <strong>[privacy@example.com]</strong>.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Passwords are hashed, sessions use signed, expiring tokens in HttpOnly
          cookies, login attempts are rate limited and accounts lock after
          repeated failures.
        </p>
      </Section>
    </div>
  )
}
