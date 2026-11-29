/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  transpilePackages: ['three'],
  images: { unoptimized: true }
};
export default nextConfig;
