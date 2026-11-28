import path from "path";
import type { NextConfig } from "next";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
if (process.env.NODE_ENV === "production" && !apiBaseUrl) {
  throw new Error("NEXT_PUBLIC_API_BASE_URL must be set for production builds");
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${apiBaseUrl ?? "http://localhost:8000/api/v1"}/:path*` }];
  },
};

export default nextConfig;
