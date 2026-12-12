import type { NextConfig } from 'next';

const securityHeaders = [
  {
    key: 'Permissions-Policy',
    value: 'microphone=(self), display-capture=(self), camera=(self), geolocation=(), payment=()',
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'img.clerk.com' },
      { protocol: 'https', hostname: 'clerk.com' },
    ],
  },
  serverExternalPackages: ['ffmpeg-static', 'ws', 'postgres'],
  outputFileTracingIncludes: {
    '/api/sessions/*/transcribe': ['./node_modules/ffmpeg-static/**/*'],
    '/api/admin/media/question-audio/srt': ['./node_modules/ffmpeg-static/**/*'],
    '/api/admin/media/question-audio/preprocess': ['./node_modules/ffmpeg-static/**/*'],
    '/api/cron/retention': ['./public/images/brand-icon.png', './public/images/email/**/*'],
    '/api/admin/interviews/**': ['./public/images/brand-icon.png', './public/images/email/**/*'],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
