import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Almost every page is personal (member area, admin) and reads the session/database per request,
  // so Cache Components is left off. Revisit for the public marketing pages if needed.
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb", // photo uploads (max 5 MB each) + multipart overhead
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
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
