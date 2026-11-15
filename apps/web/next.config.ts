import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@personal-os/db", "@personal-os/core"],
};

export default nextConfig;
