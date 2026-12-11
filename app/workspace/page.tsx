import {getCurrentUser} from "@/lib/auth";
import FoodOpsApp from "@/app/ui";
export const dynamic="force-dynamic";
export default async function Workspace(){const user=await getCurrentUser();return <FoodOpsApp initialUser={user?{id:user.id,name:user.name,email:user.email,role:user.role}:null}/>;}
