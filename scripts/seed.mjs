/**
 * Development seed: one office bearer and two members with money moving, so the
 * dashboard and admin screens have something real to render.
 *
 *   node scripts/seed.mjs
 */
import postgres from "postgres";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/postgres";
const sql = postgres(url, { prepare: false, ssl: false, max: 1 });

const PASSWORD = "Password123";
const hash = await bcrypt.hash(PASSWORD, 12);

async function upsertMember(m) {
  const existing = await sql`select id from members where phone = ${m.phone} limit 1`;
  if (existing.length) return existing[0].id;
  const [row] = await sql`
    insert into members (name, national_id, phone, email, password_hash, role, is_admin, is_native, status, paid, payout_preference, joined_date)
    values (${m.name}, ${m.nationalId}, ${m.phone}, ${m.email ?? null}, ${hash}, ${m.role ?? "Member"},
            ${m.isAdmin ?? false}, ${m.isNative ?? true}, 'active', ${m.paid ?? true}, ${m.payout ?? "mpesa"}, ${m.joined ?? "2024-01-15"})
    returning id`;
  return row.id;
}

const chair = await upsertMember({
  name: "Grace Wanjiru",
  nationalId: "11223344",
  phone: "254700000001",
  email: "grace@example.com",
  role: "Chairperson",
  isAdmin: true,
});
const peter = await upsertMember({
  name: "Peter Otieno",
  nationalId: "22334455",
  phone: "254700000002",
  email: "peter@example.com",
  joined: "2024-03-02",
});
const amina = await upsertMember({
  name: "Amina Yusuf",
  nationalId: "33445566",
  phone: "254700000003",
  paid: false,
  joined: "2026-01-10",
});

async function seedFinance(memberId) {
  const existing = await sql`select count(*)::int as n from normal_savings where member_id = ${memberId}`;
  if (existing[0].n > 0) return;

  for (const [amount, type, day, note] of [
    ["12000.00", "deposit", "2025-11-02", "Monthly savings"],
    ["8000.00", "deposit", "2025-12-02", "Monthly savings"],
    ["15000.00", "deposit", "2026-01-06", "Monthly savings"],
    ["5000.00", "withdrawal", "2026-02-11", "School fees"],
  ]) {
    await sql`insert into normal_savings (member_id, amount, transaction_type, description, transaction_date)
              values (${memberId}, ${amount}, ${type}, ${note}, ${day})`;
  }

  for (const [amount, type, day] of [
    ["5000.00", "share", "2025-11-02"],
    ["5000.00", "share", "2026-01-06"],
    ["2000.00", "withdrawal", "2026-02-20"],
  ]) {
    await sql`insert into table_banking_shares (member_id, amount, transaction_type, transaction_date)
              values (${memberId}, ${amount}, ${type}, ${day})`;
  }

  await sql`insert into welfare_contributions (member_id, amount, contribution_type, contribution_date)
            values (${memberId}, '1500.00', 'normal', '2026-01-06'),
                   (${memberId}, '1500.00', 'normal', '2026-02-06')`;

  for (const [week, amount, status] of [
    [1, "200.00", "paid"],
    [2, "200.00", "paid"],
    [3, "200.00", "pending"],
  ]) {
    await sql`insert into weekly_contributions (member_id, amount, week_number, year, contribution_date, status, paid_date)
              values (${memberId}, ${amount}, ${week}, 2026, '2026-01-05', ${status},
                      ${status === "paid" ? sql`now()` : null})`;
  }

  const [loan] = await sql`
    insert into loans (member_id, type, amount, purpose, status, approved_by, approval_date, disbursed_on, due_on, amount_disbursed, amount_repaid, balance)
    values (${memberId}, 'normal', '20000.00', 'Stock for shop', 'active', ${chair}, now(), '2026-01-15',
            (current_date + interval '1 year')::date, '20000.00', '6000.00', '14000.00')
    returning id`;

  await sql`insert into loan_repayments (loan_id, member_id, amount, repayment_date, payment_method, reference_number, recorded_by)
            values (${loan.id}, ${memberId}, '3000.00', '2026-02-15', 'mpesa', 'QK12ABCD', ${chair}),
                   (${loan.id}, ${memberId}, '3000.00', '2026-03-15', 'mpesa', 'QK34EFGH', ${chair})`;

  await sql`insert into notifications (user_type, user_id, title, message, type)
            values ('member', ${memberId}, 'Loan approved', 'Your normal loan of KSh 20,000 was approved.', 'approval')`;
}

await seedFinance(peter);
await seedFinance(chair);

const existingAnnouncements = await sql`select count(*)::int as n from announcements`;
if (existingAnnouncements[0].n === 0) {
  await sql`insert into announcements (admin_id, title, message, priority)
            values (${chair}, 'Monthly meeting moved to Saturday', 'The March meeting will be held on Saturday 9am at the social hall.', 'important')`;
}

console.log(`seeded:
  chair   ${chair}  254700000001
  member  ${peter}  254700000002
  unpaid  ${amina}  254700000003
  password for all: ${PASSWORD}`);
await sql.end();
