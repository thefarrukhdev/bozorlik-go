/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@bozorlik/shared', '@bozorlik/ui'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
