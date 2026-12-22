import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["127.0.0.1", "192.168.1.38", "192.168.*.*", "10.*.*.*", "172.*.*.*"],
  serverExternalPackages: ["pdfjs-dist", "exceljs", "ws"],
  outputFileTracingIncludes: {
    "/pdf-worker": ["./node_modules/pdfjs-dist/build/pdf.worker.min.mjs"],
  },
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
