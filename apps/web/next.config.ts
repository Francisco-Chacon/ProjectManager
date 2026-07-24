import type { NextConfig } from "next";

const API_UPSTREAM = process.env.API_UPSTREAM_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    typedRoutes: false,
  },
  pageExtensions: ["ts", "tsx", "js", "jsx"],
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(test|spec)\.(ts|tsx)$/,
      loader: "ignore-loader",
    });
    return config;
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_UPSTREAM}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
