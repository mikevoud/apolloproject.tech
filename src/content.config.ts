import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const T = z.object({ el: z.string(), en: z.string() });

/** Στάδια του έργου (src/content/stages/*.json) */
const stages = defineCollection({
  loader: glob({ pattern: '**/[^_]*.json', base: './src/content/stages' }),
  schema: z.object({
    order: z.number(),
    slug: z.string(),
    legacy: z.string().optional(),
    title: T,
    navLabel: T,
    subtitle: T,
    scope: T,
    icon: z.object({ attrs: z.record(z.string(), z.string()), inner: z.string() }),
    materials: T.optional(),
    items: z.array(T.extend({ video: z.string().url().optional() })),
    note: T.nullable().optional(),
    images: z.array(z.string()).default([]),
    products: z.array(z.string()).default([]),
  }),
});

/** Προϊόντα / εξαρτήματα (src/content/products/*.json) – η βάση και για το μελλοντικό κατάστημα */
const products = defineCollection({
  loader: glob({ pattern: '**/[^_]*.json', base: './src/content/products' }),
  schema: z.object({
    order: z.number(),
    name: T,
    category: z.string(),
    status: z.enum(['installed', 'planned']).default('installed'),
    images: z.array(z.string()).default([]),
    description: T,
    datasheet: z.object({ url: z.string().url(), kind: z.enum(['datasheet', 'manual']) }).nullable().optional(),
    video: z.string().url().nullable().optional(),
    stores: z.array(z.object({ name: z.string(), url: z.string().url(), logo: z.string().optional() })).default([]),
    shop: z.object({
      enabled: z.boolean().default(false),
      price: z.number().nullable().optional(),
      currency: z.string().default('EUR'),
      sku: z.string().nullable().optional(),
      buyUrl: z.string().url().nullable().optional(),
      stock: z.number().nullable().optional(),
    }).default({ enabled: false, currency: 'EUR' }),
  }),
});

/** Οδηγοί σε Markdown (src/content/guides/el/*.md, src/content/guides/en/*.md) */
const guides = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    cover: z.string().optional(),
    tags: z.array(z.string()).default([]),
    products: z.array(z.string()).default([]),
    /** επιπλέον ενότητες κάτω από το κείμενο: shelly-devices, shelly-pdf, pvmount-pdf, drawings */
    extras: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { stages, products, guides };
