import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hides the floating dev badge. Errors still show.
  devIndicators: false,
  // The dev server would otherwise print what's sent, including a pasted Canvas token.
  logging: { serverFunctions: false },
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
