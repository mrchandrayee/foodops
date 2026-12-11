import {NextRequest,NextResponse} from "next/server";
import {openBizProducts} from "@/data/openbiz-products";
const BASE_DOMAIN="iapfsai.com";
export function proxy(request:NextRequest){
 const host=(request.headers.get("host")||"").split(":")[0].toLowerCase();
 if(!host.endsWith("."+BASE_DOMAIN))return NextResponse.next();
 const subdomain=host.slice(0,-BASE_DOMAIN.length-1);
 const product=openBizProducts.find(p=>p.slug===subdomain);
 if(!product||request.nextUrl.pathname!=="/")return NextResponse.next();
 const url=request.nextUrl.clone();
 url.pathname=product.slug==="foodbiz"?"/foodbiz":"/software/"+product.slug;
 return NextResponse.rewrite(url);
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]};
