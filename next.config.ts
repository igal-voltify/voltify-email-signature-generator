import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  /**
   * Next 15 devtools "Route Info" (segment explorer) can trigger RSC bundler
   * errors (SegmentViewNode missing from client manifest) and corrupted cache.
   * Disable unless you need it; pair with `npm run dev:clean` after weird dev crashes.
   */
  experimental: {
    devtoolSegmentExplorer: false,
  },
};

export default nextConfig;
