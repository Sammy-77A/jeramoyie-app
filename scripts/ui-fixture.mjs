/**
 * Temporary fixture for UI review. Creates one member with realistic balances.
 *   node scripts/ui-fixture.mjs          # create
 *   node scripts/ui-fixture.mjs --clean  # remove
 */
import postgres from "postgres";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
const local = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);
const sql = postgres(url, { prepare: false, ssl: local ? false : "require", max: 1 });
const phone = "254799111222";

if (process.argv.includes("--clean")) {
  await sql`delete from members where phone = ${phone}`;
  await sql`delete from announcements where title like 'UI REVIEW%'`;
  console.log("fixture removed");
  await sql.end();
  process.exit(0);
}

await sql`delete from members where phone = ${phone}`;
const hash = await bcrypt.hash("Password123", 12);
const [m] = await sql`
  insert into members (name, national_id, phone, email, password_hash, role, is_admin, is_native, status, paid, joined_date)
  values ('Amina Wanjiku', '44556677', ${phone}, 'amina@example.com', ${hash}, 'Member', false, true, 'active', true, '2024-03-12')
  returning id`;

const ins = async (amount, type, day, note) =>
  sql`insert into normal_savings (member_id, amount, transaction_type, description, transaction_date)
      values (${m.id}, ${amount}, ${type}, ${note}, ${day})`;

await ins("15000.00", "deposit", "2026-06-02", "Monthly savings");
await ins("15000.00", "deposit", "2026-07-02", "Monthly savings");
await ins("17500.00", "deposit", "2026-08-02", "Monthly savings");
await ins("5000.00", "withdrawal", "2026-09-14", "School fees");

await sql`insert into table_banking_shares (member_id, amount, transaction_type, transaction_date)
          values (${m.id}, '8000.00', 'share', '2026-06-02'), (${m.id}, '4000.00', 'share', '2026-08-02')`;
await sql`insert into welfare_contributions (member_id, amount, contribution_type, contribution_date)
          values (${m.id}, '1500.00', 'normal', '2026-06-02'), (${m.id}, '1500.00', 'normal', '2026-08-02')`;

for (const [week, amount, status] of [[32, "200.00", "paid"], [33, "200.00", "paid"], [34, "200.00", "paid"], [35, "200.00", "pending"]]) {
  await sql`insert into weekly_contributions (member_id, amount, week_number, year, contribution_date, status, paid_date)
            values (${m.id}, ${amount}, ${week}, 2026, '2026-08-03', ${status}, ${status === "paid" ? sql`now()` : null})`;
}

const [loan] = await sql`
  insert into loans (member_id, type, amount, purpose, status, approval_date, disbursed_on, due_on, amount_disbursed, amount_repaid, balance)
  values (${m.id}, 'normal', '30000.00', 'Stock for the shop', 'active', now() - interval '90 days',
          current_date - 90, current_date + interval '275 days', '30000.00', '6000.00', '24000.00')
  returning id`;
await sql`insert into loan_repayments (loan_id, member_id, amount, repayment_date, payment_method, reference_number)
          values (${loan.id}, ${m.id}, '3000.00', current_date - 60, 'mpesa', 'QK41ABCDE'),
                 (${loan.id}, ${m.id}, '3000.00', current_date - 30, 'mpesa', 'QK77FGHIJ')`;

await sql`insert into attendance (member_id, meeting_date, status) values
          (${m.id}, current_date - 28, 'present'), (${m.id}, current_date - 21, 'present'),
          (${m.id}, current_date - 14, 'late'), (${m.id}, current_date - 7, 'excused')`;

await sql`insert into announcements (title, message, priority)
          values ('UI REVIEW — monthly meeting', 'The September meeting moves to Saturday 9am at the social hall.', 'important')`;

console.log(`fixture member ${m.id} (${phone}) with savings, shares, welfare, loan and attendance`);
await sql.end();
