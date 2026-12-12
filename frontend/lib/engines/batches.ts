export type StockBatch = {
 id:string;batchCode:string|null;expiryDate:string|null;receivedDate:string;
 remainingQuantity:number;unitCost:number;
};
export type BatchAllocation = {batchId:string|null;batchCode:string|null;expiryDate:string|null;quantity:number;unitCost:number};

export function allocateFefo(quantity:number,batches:StockBatch[],untrackedQuantity:number,untrackedUnitCost:number,asOf:string):BatchAllocation[]{
 if(!Number.isFinite(quantity)||quantity<=0)throw new Error("Issue quantity must be positive.");
 if(!Number.isFinite(untrackedQuantity)||untrackedQuantity<0)throw new Error("Invalid untracked stock balance.");
 const ordered=[...batches].filter(b=>b.remainingQuantity>0).sort((a,b)=>{
  if(a.expiryDate&&b.expiryDate)return a.expiryDate.localeCompare(b.expiryDate)||a.receivedDate.localeCompare(b.receivedDate)||a.id.localeCompare(b.id);
  if(a.expiryDate)return -1;if(b.expiryDate)return 1;
  return a.receivedDate.localeCompare(b.receivedDate)||a.id.localeCompare(b.id);
 });
 const eligible=ordered.filter(b=>!b.expiryDate||b.expiryDate>=asOf);
 const available=eligible.reduce((sum,b)=>sum+b.remainingQuantity,0)+untrackedQuantity;
 if(quantity>available+1e-8)throw new Error("Insufficient non-expired batch stock. Quarantine expired stock before sale.");
 let remaining=quantity;
 const allocations:BatchAllocation[]=[];
 for(const batch of eligible){
  if(remaining<=1e-8)break;
  const used=Math.min(remaining,batch.remainingQuantity);
  if(used<=0)continue;
  allocations.push({batchId:batch.id,batchCode:batch.batchCode,expiryDate:batch.expiryDate,quantity:used,unitCost:batch.unitCost});
  remaining-=used;
 }
 if(remaining>1e-8&&untrackedQuantity>0){
  const used=Math.min(remaining,untrackedQuantity);
  allocations.push({batchId:null,batchCode:null,expiryDate:null,quantity:used,unitCost:untrackedUnitCost});
  remaining-=used;
 }
 if(remaining>1e-8)throw new Error("Batch allocation could not fulfil the requested quantity.");
 return allocations;
}
