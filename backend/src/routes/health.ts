import type { VercelRequest,VercelResponse } from "@vercel/node";
import {setCors} from "../lib/http.js";
export default function health(req:VercelRequest,res:VercelResponse){setCors(req,res);res.setHeader("Cache-Control","no-store");if(req.method==="OPTIONS")return res.status(204).end();return res.status(200).json({ok:true,service:"foodops-api",runtime:"vercel-nodejs",databaseConfigured:Boolean(process.env.DATABASE_URL)});}
