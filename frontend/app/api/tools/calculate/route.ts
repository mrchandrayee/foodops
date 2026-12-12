import {NextRequest,NextResponse} from "next/server";
import {runSupportedTool} from "@/lib/engines/menu-costing";
import {allTools} from "@/lib/catalog";
import {getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
export async function POST(req:NextRequest){
 const user=await getCurrentUser();
 if(!user)return NextResponse.json({error:"Authentication required"},{status:401});
 try{
  const body=await req.json();
  if(!body || typeof body.toolId!=="string")return NextResponse.json({error:"toolId is required"},{status:400});
  const tool=allTools.find(t=>t.id===body.toolId);
  if(!tool)return NextResponse.json({error:"Unknown tool"},{status:404});
  const result=runSupportedTool(tool.name,body.input,tool.moduleId);
  return NextResponse.json({toolId:tool.id,toolName:tool.name,result});
 }catch(error){
  const message=error instanceof Error?error.message:"Calculation failed";
  return NextResponse.json({error:message},{status:400});
 }
}
