import { describe, expect, it } from 'vitest';
import {
  detectSocialPlatform,
  getSocialBrandLogoSrc,
  isMonochromeDarkSocialBrand,
} from './detect-platform';

describe('detectSocialPlatform regex & platform-agnostic fallback', () => {
  it('maps major social domains and subdomains to real brand keys', () => {
    expect(detectSocialPlatform('https://www.instagram.com/klinikamanah/')).toBe('instagram');
    expect(detectSocialPlatform('https://x.com/amanah_health')).toBe('x');
    expect(detectSocialPlatform('https://twitter.com/amanah_health')).toBe('x');
    expect(detectSocialPlatform('https://fb.com/klinikamanah')).toBe('facebook');
    expect(detectSocialPlatform('https://youtu.be/dQw4w9WgXcQ')).toBe('youtube');
    expect(detectSocialPlatform('https://vt.tiktok.com/ZSY123/')).toBe('tiktok');
    expect(detectSocialPlatform('https://www.linkedin.com/company/amanah/')).toBe('linkedin');
    expect(detectSocialPlatform('https://t.me/komunitas_sehat')).toBe('telegram');
    expect(detectSocialPlatform('https://discord.gg/abcdef')).toBe('discord');
    expect(detectSocialPlatform('https://github.com/amanah-oss')).toBe('github');
    expect(detectSocialPlatform('https://wa.me/6281234567890')).toBe('whatsapp');
    expect(detectSocialPlatform('https://www.threads.net/@klinikamanah')).toBe('threads');
  });

  it('falls back to platform-agnostic website icon for arbitrary custom URLs', () => {
    expect(detectSocialPlatform('https://klinikamanah.id/portal')).toBe('website');
    expect(getSocialBrandLogoSrc('website')).toBeNull();
    expect(getSocialBrandLogoSrc('instagram')).toBe('/brands/social/instagram.svg');
    expect(isMonochromeDarkSocialBrand('github')).toBe(true);
    expect(isMonochromeDarkSocialBrand('instagram')).toBe(false);
  });
});
