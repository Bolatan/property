import { z } from 'zod';
import { defineCollection, defineConfig, fields } from 'v0-cms/config';

export default defineConfig({
  collections: {
    team: defineCollection({
      label: 'Team',
      body: false,
      titleField: 'name',
      schema: z.object({
        name: z.string().min(1),
        title: z.string().min(1),
        bio: fields.textarea(),
        photo: fields.image().optional(),
        photoCompact: z.boolean().optional().default(false),
        photoCompactZoom: z.boolean().optional().default(false),
        photoPaddedBottom: z.boolean().optional().default(false),
        email: fields.email().optional(),
        phone: z.string().optional(),
        linkedin: fields.url().optional(),
        placeholder: z.boolean().optional().default(false),
        order: z.number().int().default(0),
      }),
    }),
  },
});
