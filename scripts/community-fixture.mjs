/**
 * Temporary fixture for reviewing the community portal.
 *   node scripts/community-fixture.mjs          # create
 *   node scripts/community-fixture.mjs --clean  # remove
 */
import postgres from "postgres";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
const local = /(^|\/\/)(localhost|127\.0\.0\.1)/.test(url);
const sql = postgres(url, { prepare: false, ssl: local ? false : "require", max: 1 });
const phone = "254799222333";

if (process.argv.includes("--clean")) {
  await sql`delete from community_customers where phone_number = ${phone}`;
  await sql`delete from community_products where product_name like 'UI REVIEW%'`;
  console.log("community fixture removed");
  await sql.end();
  process.exit(0);
}

await sql`delete from community_customers where phone_number = ${phone}`;
await sql`delete from community_products where product_name like 'UI REVIEW%'`;

const hash = await bcrypt.hash("Password123", 12);
const [customer] = await sql`
  insert into community_customers (full_name, phone_number, national_id, email, password_hash, status, created_at)
  values ('Brian Otieno', ${phone}, '99001122', 'brian@example.com', ${hash}, 'active', now() - interval '140 days')
  returning id`;

const [product] = await sql`
  insert into community_products (product_name, product_type, description, minimum_amount, maximum_amount, interest_rate, penalty_rate, duration_in_months, requires_approval, is_active)
  values ('UI REVIEW biashara loan', 'okoa_loan', 'Working capital for small traders.', '2000.00', '50000.00', '10.00', '2.00', 3, true, true)
  returning id`;

await sql`insert into community_savings (customer_id, amount, transaction_type, reference_code, created_at) values
  (${customer.id}, '4000.00', 'deposit', 'QK12AAAA', now() - interval '120 days'),
  (${customer.id}, '4000.00', 'deposit', 'QK34BBBB', now() - interval '60 days'),
  (${customer.id}, '1500.00', 'withdrawal', 'WD77CCCC', now() - interval '20 days')`;

const [loan] = await sql`
  insert into community_loans (customer_id, product_id, amount, interest_amount, total_repayable, amount_repaid, status, approved_by, created_at)
  values (${customer.id}, ${product.id}, '12000.00', '1200.00', '13200.00', '4400.00', 'approved', ${customer.id}, now() - interval '45 days')
  returning id`;

await sql`insert into community_loan_repayments (loan_id, amount, payment_method, reference_code, created_at) values
  (${loan.id}, '2200.00', 'mpesa', 'QK88DDDD', now() - interval '30 days'),
  (${loan.id}, '2200.00', 'mpesa', 'QK99EEEE', now() - interval '10 days')`;

await sql`insert into community_withdrawal_requests (customer_id, amount, reference_code, status, created_at)
  values (${customer.id}, '1000.00', 'WR12FFFF', 'pending', now() - interval '3 days')`;

console.log(`community customer ${customer.id} (${phone}) with savings, a loan and a pending withdrawal`);
await sql.end();
