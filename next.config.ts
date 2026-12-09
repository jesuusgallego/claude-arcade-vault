import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // IPs desde las que se accede al dev server (WSL y LAN para probar en el móvil)
  allowedDevOrigins: ["172.23.48.1", "192.168.*.*"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
