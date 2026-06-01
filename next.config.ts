import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // SQLite 파일 접근을 위해 필요 (개발 편의)
  webpack: (config) => {
    config.externals.push({
      "better-sqlite3": "commonjs better-sqlite3",
    });
    return config;
  },
};

export default nextConfig;
