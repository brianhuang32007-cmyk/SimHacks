import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The floating dev badge covers the sidebar footer in demos and screen recordings.
  devIndicators: false,
  // Lets teammates on the same Wi-Fi open the dev server by this laptop's address.
  allowedDevOrigins: ["192.168.1.110", "*.local"],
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
