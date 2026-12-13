import type { APIContext } from 'astro';
import { guidesFeed } from '../../lib/rss';
export const GET = (ctx: APIContext) => guidesFeed('en', ctx.site);
