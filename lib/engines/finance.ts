import {z} from "zod";
export const expenseInput=z.object({
 expenseDate:z.string().date(),category:z.string().trim().min(2).max(80),description:z.string().trim().min(3).max(240),
 amount:z.number().positive().finite(),paymentMethod:z.enum(["cash","upi","card","bank","credit"]),
 vendor:z.string().trim().max(160).optional(),reference:z.string().trim().max(120).optional(),notes:z.string().trim().max(500).optional()
}).strict();
export const cashbookInput=z.object({
 entryDate:z.string().date(),entryType:z.enum(["cash_in","cash_out","bank_deposit","bank_withdrawal","adjustment"]),
 amount:z.number().positive().finite(),category:z.string().trim().min(2).max(80),
 description:z.string().trim().min(3).max(240),reference:z.string().trim().max(120).optional()
}).strict();
export const cashClosingInput=z.object({
 businessDate:z.string().date(),openingFloat:z.number().nonnegative().finite(),
 actualCash:z.number().nonnegative().finite(),closedBy:z.string().trim().min(2).max(100),notes:z.string().trim().max(500).optional()
}).strict();
export function calculateCashExpected(args:{openingFloat:number;cashSales:number;cashIn:number;cashOut:number;cashRefunds:number;bankDeposits:number;bankWithdrawals:number}){
 const values=Object.values(args);if(values.some(x=>!Number.isFinite(x)||x<0))throw new Error("Cash reconciliation inputs must be non-negative finite amounts.");
 return round(args.openingFloat+args.cashSales+args.cashIn+args.bankWithdrawals-args.cashOut-args.cashRefunds-args.bankDeposits);
}
export function calculateCashVariance(expected:number,actual:number){if(!Number.isFinite(expected)||!Number.isFinite(actual)||expected<0||actual<0)throw new Error("Invalid cash count.");return round(actual-expected);}
function round(n:number){return Math.round((n+Number.EPSILON)*100)/100;}
