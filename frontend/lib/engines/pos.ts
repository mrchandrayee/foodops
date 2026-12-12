import { z } from "zod";

export const menuItemInput = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(120),
  price: z.number().nonnegative(),
  description: z.string().trim().max(500).optional(),
}).strict();

export const recipeInput = z.object({
  menuItemId: z.string().uuid(),
  yieldQuantity: z.number().positive().default(1),
  instructions: z.string().trim().max(2000).optional(),
  lines: z.array(z.object({
    itemId: z.string().uuid(),
    quantity: z.number().positive(),
  }).strict()).min(1).max(100),
}).strict().superRefine((d,ctx)=>{
  if(new Set(d.lines.map(x=>x.itemId)).size!==d.lines.length)
    ctx.addIssue({code:"custom",path:["lines"],message:"An ingredient can appear only once in a recipe."});
});

export const posOrderInput = z.object({
  orderNumber: z.string().trim().min(1).max(64),
  channel: z.enum(["counter","dine_in","takeaway","online","delivery"]).default("counter"),
  notes: z.string().trim().max(500).optional(),
  lines: z.array(z.object({
    menuItemId:z.string().uuid(),
    quantity:z.number().positive().max(500),
  }).strict()).min(1).max(100),
}).strict();

export function calculateOrderLines(
  requested: z.infer<typeof posOrderInput>["lines"],
  menu: Array<{id:string;name:string;price:number}>,
) {
  const byId=new Map(menu.map(x=>[x.id,x]));
  return requested.map(line=>{
    const item=byId.get(line.menuItemId);
    if(!item)throw new Error("Menu item is unavailable.");
    return {menuItemId:item.id,itemName:item.name,quantity:line.quantity,unitPrice:item.price,lineTotal:round(item.price*line.quantity)};
  });
}

export function aggregateRecipeDepletion(
  orderLines:Array<{menuItemId:string;quantity:number}>,
  recipes:Array<{menuItemId:string;yieldQuantity:number;itemId:string;quantity:number}>,
) {
  const totals=new Map<string,number>();
  for(const sold of orderLines){
    const recipe=recipes.filter(r=>r.menuItemId===sold.menuItemId);
    if(!recipe.length)throw new Error("A sellable menu item has no active recipe.");
    const yieldQty=recipe[0].yieldQuantity;
    if(!Number.isFinite(yieldQty)||yieldQty<=0)throw new Error("Recipe yield must be positive.");
    for(const row of recipe){
      if(row.yieldQuantity!==yieldQty)throw new Error("Recipe lines have inconsistent yields.");
      totals.set(row.itemId,round((totals.get(row.itemId)||0)+(row.quantity/yieldQty)*sold.quantity));
    }
  }
  return [...totals.entries()].map(([itemId,quantity])=>({itemId,quantity}));
}

function round(n:number){return Math.round((n+Number.EPSILON)*10000)/10000;}

export const paymentInput=z.object({
 orderId:z.string().uuid(),amount:z.number().positive(),method:z.enum(["cash","upi","card","bank_transfer","wallet","other"]),
 reference:z.string().trim().max(120).optional()
}).strict();
export const voidOrderInput=z.object({
 orderId:z.string().uuid(),reason:z.string().trim().min(3).max(300)
}).strict();

export const refundInput=z.object({
 orderId:z.string().uuid(),amount:z.number().positive(),method:z.enum(["cash","upi","card","bank_transfer","wallet","other"]),
 reason:z.string().trim().min(3).max(300),reference:z.string().trim().max(120).optional()
}).strict();
