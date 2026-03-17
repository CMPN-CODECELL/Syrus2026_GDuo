import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow importing Three.js modules
  transpilePackages: ['three'],
  // Silence Turbopack config mismatch (Next.js 16 defaults to Turbopack)
  turbopack: {},
};

export default nextConfig;
