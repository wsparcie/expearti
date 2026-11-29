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

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/" className="text-sm text-indigo-600 hover:text-indigo-500">
        ← Back
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-gray-900">Terms of Service</h1>
      <p className="mt-2 text-sm text-gray-500">Last updated: 29 November 2026</p>

      <Section title="Acceptance">
        <p>
          By creating an account or using Expearti you agree to these terms. If
          you do not agree, do not use the service.
        </p>
      </Section>

      <Section title="The service">
        <p>
          Expearti helps groups plan trips, record expenses in multiple
          currencies, and calculate who owes whom. We do not process payments.
          Calculations are provided for convenience; always check them before
          making payments.
        </p>
      </Section>

      <Section title="Your account">
        <p>
          Provide accurate information and keep your credentials secure. You are
          responsible for activity under your account. Do not share your account
          or use someone else&apos;s.
        </p>
      </Section>

      <Section title="Acceptable use">
        <ul className="list-disc pl-5">
          <li>Do not misuse the service or try to disrupt it.</li>
          <li>Do not attempt to access other users&apos; data or accounts.</li>
          <li>Do not upload or post unlawful content.</li>
          <li>Do not send spam or automated bulk requests.</li>
        </ul>
        <p>
          We may suspend or remove accounts that breach these rules.
        </p>
      </Section>

      <Section title="Data you enter about others">
        <p>
          Participants should be identified by a nickname only. You must have a
          lawful reason to enter any data about other people, and you must not
          enter sensitive personal data. You are responsible for what you enter.
          See the{' '}
          <Link href="/privacy" className="text-indigo-600 hover:text-indigo-500">
            Privacy Policy
          </Link>
          .
        </p>
      </Section>

      <Section title="Availability">
        <p>
          We aim to keep the service available but do not guarantee
          uninterrupted access. Features may change or be withdrawn, and
          maintenance may cause short outages.
        </p>
      </Section>

      <Section title="Liability">
        <p>
          The service is provided &quot;as is&quot; without warranties. To the
          extent permitted by law, the operator is not liable for indirect or
          consequential losses, or for financial decisions made using the
          calculations. Nothing in these terms limits liability that cannot be
          limited by law or your rights as a consumer.
        </p>
      </Section>

      <Section title="Ending your use">
        <p>
          You can delete your account at any time by contacting us (see below). We may
          suspend accounts that breach these terms.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          We may update these terms. Material changes will be announced in the
          service, and continued use after they take effect means acceptance.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions about these terms:{' '}
          <a href="mailto:privacy@ksztabert.eu" className="text-indigo-600 hover:text-indigo-500">privacy@ksztabert.eu</a>.
        </p>
      </Section>
    </div>
  )
}
