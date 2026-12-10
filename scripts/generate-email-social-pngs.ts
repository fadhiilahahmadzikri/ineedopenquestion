import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import {
  EMAIL_SOCIAL_PNG_LOGOS,
  EMAIL_THEME_TOKENS,
  SOCIAL_BRAND_LOGOS,
} from '../src/shared/config';

const WEBSITE_GLOBE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${EMAIL_THEME_TOKENS.FG_PRIMARY}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`;

function normalizeSvgForWhiteEmailIcon(rawSvg: string, sizePx: number): string {
  const color = EMAIL_THEME_TOKENS.FG_PRIMARY;
  return rawSvg
    .replace(/\s(?:width|height)="[^"]*"/gi, '')
    .replace(/\sfill="(?!none)[^"]*"/gi, ` fill="${color}"`)
    .replace(/\sstroke="(?!none)[^"]*"/gi, ` stroke="${color}"`)
    .replace(/<svg\b/i, `<svg width="${sizePx}" height="${sizePx}" style="color:${color};display:block;"`);
}

async function main() {
  const sizePx = EMAIL_THEME_TOKENS.SOCIAL_ICON_RASTER_PX;
  const publicDir = path.resolve(process.cwd(), 'public');
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage({
      viewport: { width: sizePx, height: sizePx },
      deviceScaleFactor: 1,
    });

    const entries = Object.entries(EMAIL_SOCIAL_PNG_LOGOS) as Array<
      [keyof typeof EMAIL_SOCIAL_PNG_LOGOS, string]
    >;

    for (const [key, outputPublicPath] of entries) {
      const rawSvg =
        key === 'website'
          ? WEBSITE_GLOBE_SVG
          : fs.readFileSync(
              path.join(publicDir, SOCIAL_BRAND_LOGOS[key].replace(/^\//, '')),
              'utf8',
            );

      const normalizedSvg = normalizeSvgForWhiteEmailIcon(rawSvg, sizePx);
      await page.setContent(
        `<!doctype html><html><body style="margin:0;padding:0;background:transparent;width:${sizePx}px;height:${sizePx}px;display:flex;align-items:center;justify-content:center;overflow:hidden;">${normalizedSvg}</body></html>`,
      );

      const outFile = path.join(publicDir, outputPublicPath.replace(/^\//, ''));
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      await page.screenshot({
        path: outFile,
        type: 'png',
        omitBackground: true,
      });
      console.log(`Generated ${outputPublicPath} (${sizePx}x${sizePx})`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
