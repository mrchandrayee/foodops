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
 const supported=useMemo(()=>["Recipe Cost Calculator","Combo/Thali Cost Calculator","Bulk Recipe Costing","Beverage Recipe Costing","Menu Pricing (Food Cost %)","Beverage Pricing","Contribution Margin Calculator","Contribution Margin","Food Cost % Tracker"].includes(tool.name),[tool.name]);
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
   {result&&<div className="result-panel"><div className="result-heading"><span><CheckCircle2/> Calculation result</span><button className="primary" disabled={busy} onClick={()=>void saveResult()}><Save size={15}/> Save result</button></div><div className="result-grid">{Object.entries(result).filter(([k,v])=>typeof v==="number"||v===null).map(([k,v])=><div className="result-item" key={k}><small>{k.replaceAll(/([A-Z])/g," $1").replaceAll("_"," ")}</small><b>{v===null?"Not provided":k.toLowerCase().includes("percent")?Number(v).toFixed(2)+"%":money(Number(v))}</b></div>)}</div>{Array.isArray(result.lines)&&<div className="result-lines"><h4>Ingredient breakdown</h4>{result.lines.map((line:any)=><div key={line.name}><span>{line.name} ({line.quantity} {line.unit})</span><b>{money(line.wastageAdjustedCost)}</b></div>)}</div>}</div>}
   {error&&<p className="error">{error}</p>}{notice&&<p className="success-notice">{notice}</p>}
   </section>
  </>}
 </div>;
}
