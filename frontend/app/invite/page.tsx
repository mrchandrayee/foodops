import {Suspense} from "react";
import InviteForm from "./invite-form";
export default function InvitePage(){
 return <Suspense fallback={<main className="invite-page"><section className="invite-card">Loading invitation…</section></main>}><InviteForm/></Suspense>;
}
