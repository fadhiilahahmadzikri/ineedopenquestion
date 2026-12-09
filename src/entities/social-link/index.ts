export {
  SOCIAL_PLATFORM_TEMPLATES,
  detectSocialPlatform,
  getSocialBrandLogoSrc,
  getSocialPlatformLabel,
  isMonochromeDarkSocialBrand,
  isValidSocialPlatformKey,
  type SocialBrandKey,
  type SocialPlatformKey,
  type SocialPlatformTemplate,
} from './lib/detect-platform';
export {
  createSocialLinkSchema,
  socialLinkRecordSchema,
  updateSocialLinkSchema,
  type CreateSocialLinkInput,
  type SocialLinkRecord,
  type UpdateSocialLinkInput,
} from './model/schemas';
export { SocialPlatformLogo } from './ui/SocialPlatformLogo';
