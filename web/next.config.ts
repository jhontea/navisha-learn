import type { NextConfig } from "next";

const backendURL = process.env.BACKEND_URL;

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    optimizePackageImports: ['react-markdown', 'rehype-highlight', 'remark-gfm'],
  },
  ...(backendURL ? {
    async rewrites() {
      return [
        {
          source: "/api/:path*",
          destination: `${backendURL}/api/:path*`,
        },
      ];
    },
  } : {
    async rewrites() {
      return [];
    },
  }),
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
