import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "ais-dev-ouezzazzro2rbynmhdstkr-267115476224.asia-east1.run.app",
    "ais-pre-ouezzazzro2rbynmhdstkr-267115476224.asia-east1.run.app",
    "*.asia-east1.run.app",
    "ais-dev-squ6titnutb25ocpvd5zlh-832359619429.asia-southeast1.run.app",
    "ais-pre-squ6titnutb25ocpvd5zlh-832359619429.asia-southeast1.run.app",
    "*.asia-southeast1.run.app",
    "*.run.app",
    "aistudio.google.com",
    "*.google.com",
    "*.googleusercontent.com",
    "localhost",
    "127.0.0.1",
  ],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

export default nextConfig;
