import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { PageHeader, Card, linkClass } from "@/components/ui";
import { PrintConstitutionButton } from "./print-button";

export const metadata = { title: "Constitution" };

type Article = {
  number: string;
  title: string;
  body: string;
  points?: string[];
};

/**
 * The legacy app shipped this as one static HTML file. The wording is kept,
 * but the figures are the ones the code actually enforces (2x savings, the
 * 500,000 cap, the uwezo tiers); the old page and old code had already drifted
 * apart, and a constitution that quotes the wrong limit is worse than none.
 */
const ARTICLES: Article[] = [
  {
    number: "Article I",
    title: "Name and objective",
    body:
      "The name of this organisation is Jeramoyie Self-Help Group. Its objective is to promote the socio-economic welfare of members through systematic savings, affordable credit and mutual social support.",
  },
  {
    number: "Article II",
    title: "Membership",
    body: "Membership is open to individuals who share the goal of the group and accept these rules.",
    points: [
      "A non-refundable registration fee, set by the committee, is payable on joining. The account opens for savings, loans and welfare only once that fee is recorded.",
      "Members must take part in meetings and meet the savings, shares and welfare contributions the committee sets.",
      "A member whose conduct harms the group's funds may be suspended by the committee; suspension is recorded with its reason in the audit log.",
    ],
  },
  {
    number: "Article III",
    title: "Savings, shares and contributions",
    body: "The group keeps two savings books plus share capital.",
    points: [
      "Normal savings are held for withdrawal on notice and form the base for borrowing.",
      "Table banking shares are the member's capital in the group and are refundable on exit as the committee determines.",
      "Weekly contributions are recorded per ISO week. A week with nothing recorded is reported to the office as owing.",
      "Every deposit, share purchase and withdrawal writes a ledger row with the balance that followed it, so the statement can always be rebuilt.",
    ],
  },
  {
    number: "Article IV",
    title: "Loans",
    body: "Three loan books are offered, each with its own ceiling and term.",
    points: [
      "Normal loan: up to twice the member's normal savings, capped at KSh 500,000, repayable within 12 months.",
      "Uwezo loan: fixed tiers of KSh 5,000 or KSh 10,000, requiring a KSh 1,000 or KSh 2,000 welfare contribution respectively, repayable within 3 months.",
      "Table banking loan: repayable within 3 months, secured by the member's shares.",
      "Approval: two thirds of native, paid-up members must approve for automatic approval; the Loan Chairperson may approve immediately. Every vote is recorded against the loan.",
      "Penalties: 10% accrues on an active loan not repaid within three months of disbursement.",
      "Each repayment is recorded against its loan, so a balance can never drift between books.",
    ],
  },
  {
    number: "Article V",
    title: "Welfare fund",
    body: "The welfare fund is a collective pool for bereavement, hospitalisation and catastrophic loss.",
    points: [
      "A fixed contribution is expected of every paid-up member.",
      "Claims are made on the form in the member's account and approved by the office before payment.",
      "Payout amounts per category are reviewed by the committee and recorded with their reference when paid.",
    ],
  },
  {
    number: "Article VI",
    title: "Meetings and governance",
    body: "The group is governed by an elected committee: Chairperson, Loan Chairperson, Secretary, Treasurer and Organizer.",
    points: [
      "General meetings are held at a venue and time announced in advance; the calendar is visible to members.",
      "A decision of the general meeting requires two thirds of the active membership to be present.",
      "Attendance is taken at each sitting. Present, late, excused and absent are recorded against the member, and an apology is written down with it.",
      "Minutes are written by the secretary and kept against the meeting, with each revision preserved.",
      "Committee members serve a two-year term and may serve at most two consecutive terms.",
    ],
  },
  {
    number: "Article VII",
    title: "Dividends and sharing",
    body:
      "Yearly surpluses are shared in proportion to each member's savings plus paid weekly contributions for the year.",
    points: [
      "The office runs the sharing once the year closes and can preview it before anything is written.",
      "Each payout is made by M-Pesa or cash, or reinvested into the member's savings at their request.",
      "The reference of every payout is recorded and the member is notified, so no payment is left to memory.",
    ],
  },
  {
    number: "Article VIII",
    title: "Books, records and corrections",
    body:
      "The books are the record. Nothing is reversed silently and no balance is edited by hand.",
    points: [
      "Office actions — deposits, approvals, payouts, membership changes — are written to the audit log with who did it and when.",
      "A member may download a statement at any time; it is generated from the ledger, not from stored totals.",
      "Where an error is found, it is corrected by a recorded entry that explains itself, not by deleting history.",
      "Registration payments, penalties and opening balances are each written as ledger entries with their own description.",
    ],
  },
  {
    number: "Article IX",
    title: "Amendments",
    body:
      "These rules may be amended by a decision of the general meeting. An amendment takes effect when the office records it, and the copy kept here is updated to match.",
  },
];

export default async function ConstitutionPage() {
  await requireMember();

  return (
    <div className="space-y-6">
      <PageHeader
        compact
        eyebrow="Governance"
        title="Group constitution"
        subtitle="The rules this group runs on, and the figures the system enforces."
        action={<PrintConstitutionButton />}
      />

      <article className="jm-block px-6 py-8 sm:px-10 sm:py-10">
        <header className="border-b border-line pb-6">
          <p className="jm-eyebrow">Jeramoyie Self-Help Group</p>
          <h2 className="jm-display mt-3 text-2xl sm:text-3xl">Constitution and rules</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-body">
            Adopted on 1 January 2025 and kept current by the committee. Where a figure appears here, it is
            the figure the system applies when a member applies, contributes or is paid out.
          </p>
        </header>

        <div className="divide-y divide-line">
          {ARTICLES.map((article) => (
            <section key={article.number} className="py-6">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-accent-600">
                {article.number}
              </p>
              <h3 className="mt-1.5 text-base font-semibold tracking-tight text-ink">{article.title}</h3>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body">{article.body}</p>
              {article.points ? (
                <ul className="mt-3 max-w-2xl space-y-2">
                  {article.points.map((point) => (
                    <li key={point} className="border-l-2 border-line pl-4 text-sm leading-relaxed text-body">
                      {point}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>

        <footer className="border-t border-line pt-6 text-xs text-muted">
          <p>
            Figures enforced by the system today: normal loan limit 2× savings capped at KSh 500,000; uwezo tiers
            KSh 5,000 / 10,000; loan term 12 months (3 for uwezo and table banking); penalty 10% after three months;
            approval at two thirds of native paid-up members.
          </p>
          <p className="mt-2">
            Questions, or a change the committee should consider? Raise it at the next meeting — see the{" "}
            <Link href="/dashboard" className={linkClass}>
              dashboard
            </Link>{" "}
            for announcements.
          </p>
        </footer>
      </article>
    </div>
  );
}
