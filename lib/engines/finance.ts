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
 actualCash:z.number().nonnegative().finite(),closedBy:z.string().trim().min(2).max(100),notes:z.string().trim().max(500).optional(),cashCounts:z.array(z.object({denomination:z.number().positive(),count:z.number().int().nonnegative().max(100000)}).strict()).max(12).optional()
}).strict().superRefine((d,ctx)=>{if(d.cashCounts){const denoms=d.cashCounts.map(x=>x.denomination);if(new Set(denoms).size!==denoms.length)ctx.addIssue({code:"custom",message:"Cash denominations must be unique."});const total=d.cashCounts.reduce((s,x)=>s+x.denomination*x.count,0);if(Math.abs(total-d.actualCash)>0.009)ctx.addIssue({code:"custom",message:"Denomination total must equal physical cash counted."});}});
export function calculateCashExpected(args:{openingFloat:number;cashSales:number;cashIn:number;cashOut:number;cashRefunds:number;bankDeposits:number;bankWithdrawals:number}){
 const values=Object.values(args);if(values.some(x=>!Number.isFinite(x)||x<0))throw new Error("Cash reconciliation inputs must be non-negative finite amounts.");
 return round(args.openingFloat+args.cashSales+args.cashIn+args.bankWithdrawals-args.cashOut-args.cashRefunds-args.bankDeposits);
}
export function calculateCashVariance(expected:number,actual:number){if(!Number.isFinite(expected)||!Number.isFinite(actual)||expected<0||actual<0)throw new Error("Invalid cash count.");return round(actual-expected);}
function round(n:number){return Math.round((n+Number.EPSILON)*100)/100;}
