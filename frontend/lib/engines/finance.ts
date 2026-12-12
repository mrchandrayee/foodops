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


export function calculateSalesReconciliation(lines:Array<{channel:string;method:string;systemAmount:number;actualAmount:number}>){
 if(!Array.isArray(lines)||lines.length>500)throw new Error("Enter between 1 and 500 payment reconciliation lines.");
 const seen=new Set<string>();
 const reconciled=lines.map(line=>{if(!line.channel.trim()||!line.method.trim()||![line.systemAmount,line.actualAmount].every(x=>Number.isFinite(x)&&x>=0))throw new Error("Payment channel, method and non-negative amounts are required.");const key=line.channel+"|"+line.method;if(seen.has(key))throw new Error("Duplicate channel and payment method line: "+key);seen.add(key);const variance=round(line.actualAmount-line.systemAmount);return {...line,variance,status:Math.abs(variance)<0.01?"Matched":variance<0?"Shortage":"Overage"};});
 const systemTotal=round(reconciled.reduce((s,x)=>s+x.systemAmount,0)),actualTotal=round(reconciled.reduce((s,x)=>s+x.actualAmount,0)),netVariance=round(actualTotal-systemTotal),absoluteVariance=round(reconciled.reduce((s,x)=>s+Math.abs(x.variance),0));
 return {lines:reconciled,systemTotal,actualTotal,netVariance,absoluteVariance,matchedLines:reconciled.filter(x=>x.status==="Matched").length,varianceLines:reconciled.filter(x=>x.status!=="Matched").length,shortageLines:reconciled.filter(x=>x.status==="Shortage").length,overageLines:reconciled.filter(x=>x.status==="Overage").length};
}
