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
      <p className="mt-2 text-sm text-gray-500">
        This is a template. Review and adapt it before a public deployment.
      </p>

      <Section title="Acceptance">
        <p>
          By creating an account or using Expearti you agree to these terms. If
          you do not agree, do not use the service.
        </p>
      </Section>

      <Section title="The service">
        <p>
          Expearti helps groups plan trips, record expenses in multiple
          currencies, and calculate who owes whom. Calculations are provided for
          convenience; always check them before making payments.
        </p>
      </Section>

      <Section title="Your account">
        <p>
          Keep your credentials secure and provide accurate information. You are
          responsible for activity under your account and for not entering
          personal data about other people: participants should be identified by
          a nickname only.
        </p>
      </Section>

      <Section title="Acceptable use">
        <p>
          Do not misuse the service, attempt to access other users&apos; data, or
          upload unlawful content.
        </p>
      </Section>

      <Section title="Availability and liability">
        <p>
          The service is provided &quot;as is&quot; without warranties. To the
          extent permitted by law, the operator is not liable for indirect or
          consequential losses, or for financial decisions made using the
          calculations.
        </p>
      </Section>

      <Section title="Changes and governing law">
        <p>
          We may update these terms; continued use means acceptance. Governing
          law: <strong>[jurisdiction]</strong>.
        </p>
      </Section>
    </div>
  )
}
