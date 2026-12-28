import type { NextConfig } from "next";

const frameAncestors = process.env.FRAME_ANCESTORS ?? "*";

const nextConfig: NextConfig = {
  // Docker sliko sestavimo iz samostojne gradnje, lokalna gradnja ostane nespremenjena
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${frameAncestors}`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
