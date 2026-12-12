import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel builds the Next.js application from the frontend project root.
  // The legacy database implementation is intentionally not removed until
  // every route has moved to the PostgreSQL API and compatibility tests pass.
};

export default nextConfig;
