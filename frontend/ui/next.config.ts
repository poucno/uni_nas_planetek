import type { NextConfig } from "next";

const frameAncestors = process.env.FRAME_ANCESTORS ?? "*";
const isStaticExport = process.env.NEXT_OUTPUT === "export";
const basePath = process.env.NEXT_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Docker sliko sestavimo iz samostojne gradnje, za Otok znanja pa statični izvoz
  output: isStaticExport
    ? "export"
    : process.env.NEXT_OUTPUT === "standalone"
      ? "standalone"
      : undefined,
  basePath: basePath || undefined,
  images: isStaticExport ? { unoptimized: true } : undefined,
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: !isStaticExport,
  partialPrefetching: !isStaticExport,
  ...(isStaticExport
    ? {}
    : {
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
      }),
};

export default nextConfig;
