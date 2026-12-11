import type {Metadata} from "next";import "./globals.css";
export const metadata:Metadata={title:"OpenBiz by IAPFSAI | Free Business Software",description:"Free-access business software for Indian businesses, professionals and entrepreneurs."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
