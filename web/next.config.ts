import type { NextConfig } from "next";

const backendURL = process.env.BACKEND_URL ?? "http://localhost:9200";

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ['react-markdown', 'rehype-highlight', 'remark-gfm'],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendURL}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
