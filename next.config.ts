import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces a small self-contained server in .next/standalone,
  // so the same Docker image runs on Lightsail, ECS or Kubernetes.
  output: "standalone",
  poweredByHeader: false,
};

export default nextConfig;
