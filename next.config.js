/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',       // static HTML export — no Node.js required on hosting server
  trailingSlash: true,    // generates /login/index.html instead of /login.html
  images: {
    unoptimized: true,    // required for static export
  },
};

module.exports = nextConfig;
