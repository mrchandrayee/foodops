"use client";

import {useMemo,useState} from "react";
import {Calculator,Plus,Trash2,Save,AlertTriangle,CheckCircle2} from "lucide-react";

type Tool={id:string;moduleId:number;moduleName:string;name:string};
type Ingredient={name:string;quantity:string;unit:string;purchaseQuantity:string;purchaseUnit:string;purchaseCost:string;wastagePercent:string};
const blankIngredient=():Ingredient=>({name:"",quantity:"",unit:"g",purchaseQuantity:"1",purchaseUnit:"kg",purchaseCost:"",wastagePercent:"0"});
const number=(v:string)=>v===""?0:Number(v);
const money=(v:unknown)=>typeof v==="number"?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(v):"—";

export default function ToolWorkspace({tool,onSaved}:{tool:Tool;onSaved:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[result,setResult]=useState<any>(null);
 const [ingredients,setIngredients]=useState<Ingredient[]>([blankIngredient()]);
 const [values,setValues]=useState<Record<string,string>>({});
 const platformAnalytics=["Delivery Time Analysis Sheet","Order Acceptance Rate Tracker","Order Cancellation/Rejection Tracker","Platform Rating & Review Tracker","Platform Ads/Promotion ROI Tracker","Discount/Offer Impact Analyzer","Peak Hour Order Analysis","Online Order Accuracy Tracker"];
 const supported=useMemo(()=>["Recipe Cost Calculator","Combo/Thali Cost Calculator","Bulk Recipe Costing","Beverage Recipe Costing","Menu Pricing (Food Cost %)","Beverage Pricing","Contribution Margin Calculator","Contribution Margin","Food Cost % Tracker",...platformAnalytics].includes(tool.name),[tool.name]);
 const set=(key:string,value:string)=>setValues(s=>({...s,[key]:value}));
 async function calculate(input:unknown){
  setBusy(true);setError("");setNotice("");setResult(null);
  try{
   const res=await fetch("/api/tools/calculate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({toolId:tool.id,input})});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Calculation failed");setResult(data.result);
  }catch(e){setError(e instanceof Error?e.message:"Calculation failed");}
  finally{setBusy(false);}
 }
 async function saveResult(){
  if(!result)return;setBusy(true);setError("");setNotice("");
  try{
   const res=await fetch("/api/records",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({toolId:tool.id,moduleId:tool.moduleId,title:values.title||tool.name,payload:{input:resultInput,result}})});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not save result");
   setNotice("Calculation saved to your account.");setResult(null);await onSaved();
  }catch(e){setError(e instanceof Error?e.message:"Could not save result");}
  finally{setBusy(false);}
 }
 const [resultInput,setResultInput]=useState<any>(null);
 async function run(input:unknown){setResultInput(input);await calculate(input);}
 const field=(key:string,label:string,opts:{type?:"number"|"date";min?:string;step?:string;required?:boolean}={})=><label className="data-field" key={key}>{label}<input type={opts.type||"number"} min={opts.min??"0"} step={opts.step??"0.01"} required={opts.required??true} value={values[key]||""} onChange={e=>set(key,e.target.value)} /></label>;
 const select=(key:string,label:string,items:string[])=><label className="data-field" key={key}>{label}<select value={values[key]||items[0]} onChange={e=>set(key,e.target.value)}>{items.map(v=><option key={v} value={v}>{v}</option>)}</select></label>;
 const numObj=(keys:string[])=>Object.fromEntries(keys.map(k=>[k,number(values[k]||"")]));
 const recipeTool=["Recipe Cost Calculator","Combo/Thali Cost Calculator","Bulk Recipe Costing","Beverage Recipe Costing"].includes(tool.name);
 const pricingTool=["Menu Pricing (Food Cost %)","Beverage Pricing"].includes(tool.name);
 const marginTool=["Contribution Margin Calculator","Contribution Margin"].includes(tool.name);
 const foodTracker=tool.name==="Food Cost % Tracker";
 return <div className="tool-workspace">
  {!supported?<div className="not-ready"><AlertTriangle/><div><b>Workflow not released yet</b><p>This catalogue entry is listed, but its business-specific workflow, validations, calculations and reports have not been implemented or verified. It is intentionally disabled instead of showing a misleading generic form.</p><small>It will be enabled only after its own requirements, logic and tests are completed.</small></div></div>:<>
   <section className="panel tool-config">{recipeTool&&<header className="menu-excel-banner"><div className="menu-brand"><span>♨</span><div><b>FOODOPS</b><small>RESTAURANT INTELLIGENCE</small></div></div><div className="menu-banner-title"><small>MENU ENGINEERING & COSTING</small><h1>RECIPE COST CALCULATOR</h1><p>Live ingredient costing · Portion yield · Indian Rupees</p></div><div className="menu-banner-meta"><span>WORKSPACE <b>LIVE</b></span><span>MODEL <b>v1.0</b></span></div></header>}<div className="panel-head"><div><span className="eyebrow">{tool.moduleName}</span><h2>{tool.name}</h2></div><span className="free-tag">CALCULATION ENGINE</span></div>
   <p className="muted">Enter business inputs below. Calculations run on the server with validation and auditable inputs.</p>
   {recipeTool&&<form className="data-form" onSubmit={e=>{e.preventDefault();void run({ingredients:ingredients.map(i=>({name:i.name,quantity:number(i.quantity),unit:i.unit,purchaseQuantity:number(i.purchaseQuantity),purchaseUnit:i.purchaseUnit,purchaseCost:number(i.purchaseCost),wastagePercent:number(i.wastagePercent)})),batchYield:number(values.batchYield),packagingPerPortion:number(values.packagingPerPortion),laborPerBatch:number(values.laborPerBatch),overheadPerBatch:number(values.overheadPerBatch),targetFoodCostPercent:number(values.targetFoodCostPercent),...(values.sellingPricePerPortion?{sellingPricePerPortion:number(values.sellingPricePerPortion)}:{})})}}>
    <div className="engine-section"><h3>Ingredients and purchase prices</h3><p className="muted">Use matching dimensions: g/kg, ml/l, or each. Enter landed ingredient cost after eligible ITC; if ITC is unavailable, include the non-recoverable tax in purchase cost.</p>
    {ingredients.map((i,index)=><div className="ingredient-row" key={index}><div className="ingredient-title"><b>Ingredient {index+1}</b>{ingredients.length>1&&<button type="button" className="delete-btn" onClick={()=>setIngredients(rows=>rows.filter((_,n)=>n!==index))}><Trash2 size={14}/></button>}</div>
     <label className="data-field">Ingredient<input required value={i.name} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,name:e.target.value}:r))} placeholder="e.g. Paneer"/></label>
     <label className="data-field">Recipe quantity<input type="number" min="0.0001" step="any" required value={i.quantity} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,quantity:e.target.value}:r))}/></label>
     <label className="data-field">Recipe unit<select value={i.unit} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,unit:e.target.value}:r))}>{["g","kg","ml","l","each"].map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="data-field">Purchase quantity<input type="number" min="0.0001" step="any" required value={i.purchaseQuantity} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,purchaseQuantity:e.target.value}:r))}/></label>
     <label className="data-field">Purchase unit<select value={i.purchaseUnit} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,purchaseUnit:e.target.value}:r))}>{["g","kg","ml","l","each"].map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="data-field">Purchase cost (₹)<input type="number" min="0" step="0.01" required value={i.purchaseCost} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,purchaseCost:e.target.value}:r))}/></label>
     <label className="data-field">Wastage %<input type="number" min="0" max="99" step="0.1" value={i.wastagePercent} onChange={e=>setIngredients(rows=>rows.map((r,n)=>n===index?{...r,wastagePercent:e.target.value}:r))}/></label>
    </div>)}
    <button type="button" className="outline" onClick={()=>setIngredients(rows=>[...rows,blankIngredient()])}><Plus size={15}/> Add ingredient</button></div>
    <div className="field-grid">{field("batchYield","Portions produced",{min:"0.0001"})}{field("packagingPerPortion","Packaging cost per portion (₹)")}{field("laborPerBatch","Labour cost per batch (₹)")}{field("overheadPerBatch","Other batch overhead (₹)")}{field("targetFoodCostPercent","Target food cost (%)",{min:"0.01"})}{field("sellingPricePerPortion","Current selling price per portion (₹)",{required:false})}</div>
    <button className="primary" disabled={busy}><Calculator size={16}/>{busy?"Calculating…":"Calculate recipe cost"}</button>
   </form>}
   {pricingTool&&<form className="data-form" onSubmit={e=>{e.preventDefault();void run({costPerPortion:number(values.costPerPortion),targetFoodCostPercent:number(values.targetFoodCostPercent),roundingIncrement:number(values.roundingIncrement||"1"),...(values.sellingPrice?{sellingPrice:number(values.sellingPrice)}:{})})}}><div className="field-grid">{field("costPerPortion","Cost per portion (₹)")}{field("targetFoodCostPercent","Target food cost (%)",{min:"0.01"})}{field("roundingIncrement","Price rounding increment (₹)",{min:"0.01"})}{field("sellingPrice","Current selling price (₹)",{required:false})}</div><button className="primary" disabled={busy}><Calculator size={16}/>{busy?"Calculating…":"Calculate menu price"}</button></form>}
   {marginTool&&<form className="data-form" onSubmit={e=>{e.preventDefault();void run({sellingPrice:number(values.sellingPrice),ingredientCost:number(values.ingredientCost),packagingCost:number(values.packagingCost),platformCommissionPercent:number(values.platformCommissionPercent),paymentFeePercent:number(values.paymentFeePercent),otherVariableCost:number(values.otherVariableCost),fixedCostsPerMonth:number(values.fixedCostsPerMonth),...(values.expectedMonthlyUnits?{expectedMonthlyUnits:number(values.expectedMonthlyUnits)}:{})})}}><div className="field-grid">{field("sellingPrice","Selling price per order (₹)")}{field("ingredientCost","Ingredient cost (₹)")}{field("packagingCost","Packaging cost (₹)")}{field("platformCommissionPercent","Platform commission (%)")}{field("paymentFeePercent","Payment processing fee (%)")}{field("otherVariableCost","Other variable cost (₹)")}{field("fixedCostsPerMonth","Monthly fixed costs (₹)")}{field("expectedMonthlyUnits","Expected monthly units",{required:false})}</div><button className="primary" disabled={busy}><Calculator size={16}/>{busy?"Calculating…":"Calculate contribution"}</button></form>}
   {foodTracker&&<form className="data-form" onSubmit={e=>{e.preventDefault();void run({openingInventory:number(values.openingInventory),purchases:number(values.purchases),closingInventory:number(values.closingInventory),netFoodSales:number(values.netFoodSales),periodStart:values.periodStart,periodEnd:values.periodEnd})}}><div className="field-grid">{field("openingInventory","Opening food inventory at cost (₹)")}{field("purchases","Net food purchases received (₹)")}{field("closingInventory","Closing food inventory at cost (₹)")}{field("netFoodSales","Net food sales (₹)")}{field("periodStart","Period start",{type:"date"})}{field("periodEnd","Period end",{type:"date"})}</div><button className="primary" disabled={busy}><Calculator size={16}/>{busy?"Calculating…":"Calculate actual food cost"}</button></form>}
   {platformAnalytics.includes(tool.name)&&<form className="data-form" onSubmit={e=>{e.preventDefault();try{
    if(tool.name==="Delivery Time Analysis Sheet"){
     const promised=values.promisedMinutesCSV.split(",").map(Number),actual=values.actualMinutesCSV.split(",").map(Number);
     if(!promised.length||promised.length!==actual.length||promised.some(v=>!Number.isFinite(v))||actual.some(v=>!Number.isFinite(v)))throw new Error("Enter matching comma-separated promised and actual minutes.");
     void run({orders:promised.map((v,i)=>({orderId:String(i+1),promisedMinutes:v,actualMinutes:actual[i]})),onTimeToleranceMinutes:number(values.onTimeToleranceMinutes)});
    }else if(tool.name==="Order Acceptance Rate Tracker")void run({offeredOrders:number(values.offeredOrders),acceptedOrders:number(values.acceptedOrders),rejectedOrders:number(values.rejectedOrders),autoRejectedOrders:number(values.autoRejectedOrders)});
    else if(tool.name==="Order Cancellation/Rejection Tracker")void run({totalOrders:number(values.totalOrders),cancelledOrders:number(values.cancelledOrders),restaurantCancelled:number(values.restaurantCancelled),customerCancelled:number(values.customerCancelled),platformCancelled:number(values.platformCancelled)});
    else if(tool.name==="Platform Rating & Review Tracker"){
     const reviews=[1,2,3,4,5].flatMap(stars=>Array.from({length:number(values["stars"+stars])},(_,i)=>({reviewId:stars+"-"+i,stars,replied:false})));
     const replied=Math.min(reviews.length,number(values.repliedReviews));reviews.forEach((r,i)=>{r.replied=i<replied});
     void run({reviews});
    }else if(tool.name==="Platform Ads/Promotion ROI Tracker")void run({adSpend:number(values.adSpend),attributedSales:number(values.attributedSales),contributionMarginPercent:number(values.contributionMarginPercent),attributedOrders:number(values.attributedOrders)});
    else if(tool.name==="Discount/Offer Impact Analyzer")void run({baselineOrders:number(values.baselineOrders),baselineAverageOrderValue:number(values.baselineAverageOrderValue),discountedOrders:number(values.discountedOrders),discountedAverageOrderValue:number(values.discountedAverageOrderValue),contributionMarginPercent:number(values.contributionMarginPercent),discountFunding:values.discountFunding||"restaurant"});
    else if(tool.name==="Peak Hour Order Analysis")void run({hours:JSON.parse(values.hourlyData||"[]")});
    else if(tool.name==="Online Order Accuracy Tracker")void run({auditedOrders:number(values.auditedOrders),accurateOrders:number(values.accurateOrders),missingItems:number(values.missingItems),wrongItems:number(values.wrongItems),packagingErrors:number(values.packagingErrors),otherErrors:number(values.otherErrors)});
   }catch(err){setError(err instanceof Error?err.message:"Invalid input");}}}>
    {tool.name==="Delivery Time Analysis Sheet"&&<div className="field-grid"><label className="data-field">Promised minutes (comma-separated)<input required value={values.promisedMinutesCSV||""} onChange={e=>set("promisedMinutesCSV",e.target.value)} placeholder="30,35,40"/></label><label className="data-field">Actual minutes (same order)<input required value={values.actualMinutesCSV||""} onChange={e=>set("actualMinutesCSV",e.target.value)} placeholder="28,42,45"/></label>{field("onTimeToleranceMinutes","On-time tolerance (minutes)")}</div>}
    {tool.name==="Order Acceptance Rate Tracker"&&<div className="field-grid">{field("offeredOrders","Orders offered")}{field("acceptedOrders","Orders accepted")}{field("rejectedOrders","Orders rejected")}{field("autoRejectedOrders","Auto-rejected orders")}</div>}
    {tool.name==="Order Cancellation/Rejection Tracker"&&<div className="field-grid">{field("totalOrders","Total orders")}{field("cancelledOrders","Cancelled orders")}{field("restaurantCancelled","Restaurant-caused cancellations")}{field("customerCancelled","Customer-caused cancellations")}{field("platformCancelled","Platform-caused cancellations")}</div>}
    {tool.name==="Platform Rating & Review Tracker"&&<div className="field-grid">{[1,2,3,4,5].map(stars=>field("stars"+stars,stars+"-star review count"))}{field("repliedReviews","Reviews replied to")}</div>}
    {tool.name==="Platform Ads/Promotion ROI Tracker"&&<div className="field-grid">{field("adSpend","Ad spend (₹)")}{field("attributedSales","Attributed sales (₹)")}{field("contributionMarginPercent","Contribution margin (%)")}{field("attributedOrders","Attributed orders")}</div>}
    {tool.name==="Discount/Offer Impact Analyzer"&&<div className="field-grid">{field("baselineOrders","Baseline orders")}{field("baselineAverageOrderValue","Baseline average order value (₹)")}{field("discountedOrders","Offer-period orders")}{field("discountedAverageOrderValue","Offer-period average order value (₹)")}{field("contributionMarginPercent","Contribution margin (%)")}{select("discountFunding","Discount funding",["restaurant","platform","shared"])}</div>}
    {tool.name==="Peak Hour Order Analysis"&&<label className="data-field">Hourly data JSON<textarea required rows={6} value={values.hourlyData||""} onChange={e=>set("hourlyData",e.target.value)} placeholder={'[{"hour":12,"orders":20,"revenue":5000,"averagePrepMinutes":18},{"hour":13,"orders":28,"revenue":7200}]'}/></label>}
    {tool.name==="Online Order Accuracy Tracker"&&<div className="field-grid">{field("auditedOrders","Orders audited")}{field("accurateOrders","Orders packed accurately")}{field("missingItems","Missing item errors")}{field("wrongItems","Wrong item errors")}{field("packagingErrors","Packaging errors")}{field("otherErrors","Other errors")}</div>}
    <button className="primary" disabled={busy}><Calculator size={16}/>{busy?"Calculating…":"Calculate operational metrics"}</button>
   </form>}

   {result&&<div className="result-panel"><div className="result-heading"><span><CheckCircle2/> Calculation result</span><button className="primary" disabled={busy} onClick={()=>void saveResult()}><Save size={15}/> Save result</button></div><div className="result-grid">{Object.entries(result).filter(([k,v])=>typeof v==="number"||v===null).map(([k,v])=><div className="result-item" key={k}><small>{k.replaceAll(/([A-Z])/g," $1").replaceAll("_"," ")}</small><b>{v===null?"Not provided":k.toLowerCase().includes("percent")?Number(v).toFixed(2)+"%":money(Number(v))}</b></div>)}</div>{Array.isArray(result.lines)&&<div className="result-lines"><h4>Ingredient breakdown</h4>{result.lines.map((line:any)=><div key={line.name}><span>{line.name} ({line.quantity} {line.unit})</span><b>{money(line.wastageAdjustedCost)}</b></div>)}</div>}</div>}
   {error&&<p className="error">{error}</p>}{notice&&<p className="success-notice">{notice}</p>}
   </section>
  </>}
 </div>;
}
