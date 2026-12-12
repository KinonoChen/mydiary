import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: '/api/diaries/:path*',
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    }]
  },
  serverExternalPackages: ['@prisma/client', 'bcryptjs'],
};

export default nextConfig;
