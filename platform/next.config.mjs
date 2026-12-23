/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || '.next',   // the media renderer runs its own production build beside the dev server
  output: 'standalone',
  transpilePackages: ['three'],
  images: { unoptimized: true },
  /** every media address carries its version, so a returning visitor never downloads the same picture twice */
  headers: async () => [{ source: '/media/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }]
};
export default nextConfig;
