import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Bukti transfer maks 5 MB + overhead multipart
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
