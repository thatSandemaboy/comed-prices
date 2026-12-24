import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages that earlier versions had. Alerts and sign-in are not finished.
  async redirects() {
    return ["/alerts", "/login"].map((source) => ({ source, destination: "/", permanent: false }));
  },
};

export default nextConfig;
