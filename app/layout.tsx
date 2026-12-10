import type {Metadata} from "next";import "./globals.css";
export const metadata:Metadata={title:"IAPFSAI FoodOps | Restaurant & Cloud Kitchen OS",description:"324 restaurant and cloud kitchen tools by IAPFSAI Technologies."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}