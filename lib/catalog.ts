import raw from "@/data/catalog.json";
export const modules=raw.modules.map((m:any,i:number)=>({id:i,name:m[0],count:m[1]}));
export const toolsByModule:Record<string,string[]>=raw.toolsByModule;
export const allTools=modules.flatMap(m=>(toolsByModule[String(m.id)]||[]).map((name,index)=>({id:m.id===10?`10-kitchen-${index}`:m.id===11?`11-dinein-${index}`:m.id===12?`12-delivery-${index}`:m.id===13?`13-business-${index}`:`${m.id}-${index}`,moduleId:m.id,moduleName:m.name,name})));
