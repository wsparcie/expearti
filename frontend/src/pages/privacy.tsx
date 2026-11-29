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
      <p className="mt-2 text-sm text-gray-500">Last updated: 29 November 2026</p>

      <Section title="Who is responsible">
        <p>
          The controller of your personal data is the operator of this service.
          For any privacy request, write to
          {' '}<a href="mailto:privacy@ksztabert.eu" className="text-indigo-600 hover:text-indigo-500">privacy@ksztabert.eu</a>.
        </p>
      </Section>

      <Section title="What we collect and why">
        <ul className="list-disc pl-5">
          <li>
            Account data: email address, username and a hashed password, plus
            your notification settings and an optional note.
          </li>
          <li>
            Participant entries on a trip: only a display name (a nickname is
            enough; use no real names), a role and an optional note. We do not
            collect surnames, email addresses, phone numbers, sex, age or dates
            of birth for participants. Please do not put personal data in notes
            or other free-text fields.
          </li>
          <li>Trip data: trips, activities, expenses and payments.</li>
          <li>
            Transactional emails sent to registered accounts only (verification,
            password reset, expense and settlement notifications). Trip invites
            are shared as a link by the trip owner and are never emailed by us.
          </li>
          <li>
            Technical data: authentication tokens and server and network logs,
            including IP addresses, used to keep the service secure.
          </li>
        </ul>
        <p>
          We use this data to provide the trip budget and settlement service,
          to authenticate you and to send the emails you trigger.
        </p>
      </Section>

      <Section title="Legal basis">
        <p>
          Running your account and providing the service is based on GDPR art.
          6(1)(b). Security and abuse protection is based on our legitimate
          interest, GDPR art. 6(1)(f).
        </p>
      </Section>

      <Section title="Who receives your data">
        <p>
          We do not sell personal data and we use no advertising or analytics.
          We use two processors:
        </p>
        <ul className="list-disc pl-5">
          <li>Resend delivers our emails, so it receives your email address and the message.</li>
          <li>
            Cloudflare provides network, security and access services; its logs
            contain IP addresses.
          </li>
        </ul>
        <p>
          If you use the map or news features, your browser may send your
          coordinates to OpenStreetMap (map display and reverse geocoding) at
          your request.
        </p>
      </Section>

      <Section title="Retention">
        <p>
          Account data is kept until you delete your account. Deleting your
          account removes your login and anonymises your linked participant (so
          shared trips stay consistent for other members); this is irreversible.
          Verification and password-reset tokens expire automatically (24 hours
          and 1 hour). Backups are kept for a limited period and then rotated
          out.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          You have the right to access, rectify, erase, restrict the processing
          of, object to the processing of, and port your data. You can export
          your data (<code>GET /users/me/export</code>) and delete your account
          (<code>DELETE /users/me</code>) through the API while signed in, or
          ask us to do it for you, or exercise any other right, at <a href="mailto:privacy@ksztabert.eu" className="text-indigo-600 hover:text-indigo-500">privacy@ksztabert.eu</a>.
        </p>
        <p>
          You may also lodge a complaint with the Polish supervisory authority,
          the President of the Personal Data Protection Office (Prezes UODO), ul.
          Stawki 2, 00-193 Warszawa,{' '}
          <a
            href="https://uodo.gov.pl"
            target="_blank"
            rel="noreferrer"
            className="text-indigo-600 hover:text-indigo-500"
          >
            uodo.gov.pl
          </a>
          .
        </p>
      </Section>

      <Section title="Cookies and local storage">
        <p>
          We use two strictly necessary, HttpOnly cookies to keep you signed in
          (see the <Link href="/cookies" className="text-indigo-600 hover:text-indigo-500">Cookie Policy</Link>),
          and your browser&apos;s local storage holds your interface settings.
          We do not use analytics or advertising cookies.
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
