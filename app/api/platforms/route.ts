import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {platformOrderInput,payoutBatchInput,calculatePlatformPayout} from "@/lib/engines/platforms";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"platforms",false))return NextResponse.json({error:"Your workspace role does not have read access to platforms."},{status:403});
 const orders=db.prepare("SELECT id,order_date as orderDate,platform,external_order_id as externalOrderId,brand,outlet,gross_order_value as grossOrderValue,restaurant_discount as restaurantDiscount,platform_discount as platformDiscount,commission_rate as commissionRate,commission_amount as commissionAmount,commission_gst as commissionGst,payment_fee as paymentFee,other_fees as otherFees,ad_deduction as adDeduction,refund_deduction as refundDeduction,tds,tcs,expected_payout as expectedPayout,actual_payout as actualPayout,settlement_date as settlementDate,status,notes FROM platform_order_entries WHERE user_id=? ORDER BY order_date DESC,created_at DESC LIMIT 500").all(user.id);
 const batches=db.prepare("SELECT id,platform,period_start as periodStart,period_end as periodEnd,gross_sales as grossSales,expected_payout as expectedPayout,actual_payout as actualPayout,bank_reference as bankReference,bank_credit_date as bankCreditDate,notes,status,ROUND(actual_payout-expected_payout,2) as variance FROM platform_payout_batches WHERE user_id=? ORDER BY period_end DESC LIMIT 100").all(user.id);
 const summary=db.prepare("SELECT COUNT(*) as totalOrders,COALESCE(SUM(gross_order_value),0) as grossSales,COALESCE(SUM(commission_amount),0) as commission,COALESCE(SUM(expected_payout),0) as expectedPayout,COALESCE(SUM(actual_payout),0) as actualPayout,COALESCE(SUM(CASE WHEN status='unsettled' THEN 1 ELSE 0 END),0) as unsettledOrders FROM platform_order_entries WHERE user_id=?").get(user.id);
 return NextResponse.json({orders,batches,summary});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"platforms",true))return NextResponse.json({error:"Your workspace role does not have write access to platforms."},{status:403});
 if(user.role==="viewer"||u?.role==="viewer")return NextResponse.json({error:"Read-only workspace role cannot modify business data"},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="order"){
  const p=platformOrderInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid platform order.");
  const d=p.data,calc=calculatePlatformPayout({...d,paymentFee:d.paymentFee,otherFees:d.otherFees});
  const id=randomUUID(),status=d.actualPayout===undefined?"unsettled":Math.abs(d.actualPayout-calc.expectedPayout)<=1?"settled":"disputed";
  try{db.prepare("INSERT INTO platform_order_entries(id,user_id,order_date,platform,external_order_id,brand,outlet,gross_order_value,restaurant_discount,platform_discount,commission_rate,commission_amount,commission_gst_rate,commission_gst,payment_fee,other_fees,ad_deduction,refund_deduction,tds,tcs,expected_payout,actual_payout,settlement_date,status,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,d.orderDate,d.platform,d.externalOrderId,d.brand,d.outlet,d.grossOrderValue,d.restaurantDiscount,d.platformDiscount,d.commissionRate,calc.commission, d.commissionGstRate,calc.commissionGst,d.paymentFee,d.otherFees,d.adDeduction,d.refundDeduction,d.tds,d.tcs,calc.expectedPayout,d.actualPayout??null,d.settlementDate??null,status,d.notes??null);return NextResponse.json({id,...calc,status},{status:201});}
  catch(e){return fail(e instanceof Error&&e.message.includes("UNIQUE")?"This platform order ID is already recorded.":"Could not save platform order.",409);}
 }
 if(raw?.action==="payout-batch"){
  const p=payoutBatchInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid payout batch.");
  const d=p.data,id=randomUUID(),variance=Math.round((d.actualPayout-d.expectedPayout)*100)/100,status=Math.abs(variance)<=1?"matched":"variance";
  try{db.prepare("INSERT INTO platform_payout_batches(id,user_id,platform,period_start,period_end,gross_sales,expected_payout,actual_payout,bank_reference,bank_credit_date,notes,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,d.platform,d.periodStart,d.periodEnd,d.grossSales,d.expectedPayout,d.actualPayout,d.bankReference??null,d.bankCreditDate??null,d.notes??null,status);return NextResponse.json({id,variance,status},{status:201});}
  catch(e){return fail(e instanceof Error&&e.message.includes("UNIQUE")?"A payout batch for this platform and period already exists.":"Could not save payout batch.",409);}
 }
 return fail("Unknown platform action.");
}
