/** Clears the dev database so seed data is deterministic. */
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/postgres";
const sql = postgres(url, { prepare: false, ssl: false, max: 1 });

await sql`truncate table members, announcements, notifications, loans, loan_repayments, normal_savings,
          table_banking_shares, welfare_contributions, weekly_contributions, share_out_history,
          community_customers, community_products, community_loans, community_savings restart identity cascade`;
console.log("dev data cleared");
await sql.end();
