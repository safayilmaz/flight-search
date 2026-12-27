import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  // The website uses files from ../shared
  turbopack: { root: path.join(__dirname, "..") },
};

export default config;
