/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || '.next',   // the media renderer runs its own production build beside the dev server
  output: 'standalone',
  transpilePackages: ['three'],
  images: { unoptimized: true }
};
export default nextConfig;
