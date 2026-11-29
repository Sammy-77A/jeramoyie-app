/** Clears the dev database so seed data is deterministic. */
import { connect } from "./db.mjs";
const sql = await connect();


await sql`truncate table members, announcements, notifications, loans, loan_repayments, normal_savings,
          table_banking_shares, welfare_contributions, weekly_contributions, share_out_history,
          community_customers, community_products, community_loans, community_savings restart identity cascade`;
console.log("dev data cleared");
await sql.end();
