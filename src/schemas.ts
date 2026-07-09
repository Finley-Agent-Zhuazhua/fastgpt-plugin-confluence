import type { InputSchemaMetaType, OutputSchemaMetaType, SecretSchemaMetaType } from "@fastgpt-plugin/sdk-factory";
import z from "zod";

const idSchema = z.string().min(1).max(256);
const limitSchema = z.number().int().min(1).max(100).optional().nullable();
const optionalTextSchema = z.string().max(128_000).optional().nullable();

export const confluenceSecretSchema = z.object({
  siteUrl: z.string().min(1).max(512).meta({
    title: "Confluence Cloud site URL",
    description: "HTTPS Atlassian Cloud site URL, for example https://example.atlassian.net. Only *.atlassian.net hosts are accepted.",
    isSecret: false,
  } satisfies SecretSchemaMetaType),
  email: z.string().email().meta({
    title: "Atlassian account email",
    description: "Email address for Confluence Cloud basic authentication.",
    isSecret: false,
  } satisfies SecretSchemaMetaType),
  apiToken: z.string().min(1).meta({
    title: "Atlassian API token",
    description: "Confluence Cloud API token. Store it as a secret.",
    isSecret: true,
  } satisfies SecretSchemaMetaType),
});

export const listSpacesInputSchema = z.object({
  query: z.string().min(1).max(256).optional().nullable().meta({
    title: "Query",
    description: "Optional text query for space name/key.",
    toolDescription: "Optional space search query.",
  } satisfies InputSchemaMetaType),
  limit: limitSchema.meta({
    title: "Limit",
    description: "Maximum spaces to return. Defaults to 25; maximum 100.",
    toolDescription: "Maximum space count, 1-100.",
  } satisfies InputSchemaMetaType),
});

export const searchPagesInputSchema = z.object({
  cql: z.string().min(1).max(16_384).meta({
    title: "CQL",
    description: "Confluence Query Language expression, for example type=page AND space=ENG ORDER BY lastmodified DESC.",
    toolDescription: "CQL page search expression.",
  } satisfies InputSchemaMetaType),
  limit: limitSchema.meta({
    title: "Limit",
    description: "Maximum pages to return. Defaults to 25; maximum 100.",
    toolDescription: "Maximum page count, 1-100.",
  } satisfies InputSchemaMetaType),
});

export const getPageInputSchema = z.object({
  pageId: idSchema.meta({
    title: "Page ID",
    description: "Confluence page content ID.",
    toolDescription: "Confluence page ID.",
  } satisfies InputSchemaMetaType),
  includeBody: z.boolean().optional().nullable().meta({
    title: "Include body",
    description: "Whether to include storage-format HTML in the output. Defaults to true.",
    toolDescription: "Include storage-format HTML; defaults to true.",
  } satisfies InputSchemaMetaType),
});

export const createPageInputSchema = z.object({
  spaceKey: z.string().min(1).max(128).meta({
    title: "Space key",
    description: "Confluence space key where the page will be created.",
    toolDescription: "Destination Confluence space key.",
  } satisfies InputSchemaMetaType),
  title: z.string().min(1).max(512).meta({
    title: "Title",
    description: "Page title.",
    toolDescription: "Page title.",
  } satisfies InputSchemaMetaType),
  storageHtml: z.string().min(1).max(128_000).meta({
    title: "Storage HTML",
    description: "Confluence storage-format HTML for the page body.",
    toolDescription: "Confluence storage-format HTML body.",
  } satisfies InputSchemaMetaType),
  parentPageId: idSchema.optional().nullable().meta({
    title: "Parent page ID",
    description: "Optional parent page content ID.",
    toolDescription: "Optional parent page ID.",
  } satisfies InputSchemaMetaType),
});

export const updatePageInputSchema = z.object({
  pageId: idSchema.meta({
    title: "Page ID",
    description: "Confluence page content ID to update.",
    toolDescription: "Confluence page ID.",
  } satisfies InputSchemaMetaType),
  title: z.string().min(1).max(512).optional().nullable().meta({
    title: "Title",
    description: "Optional replacement page title. Defaults to the current title.",
    toolDescription: "Optional replacement page title.",
  } satisfies InputSchemaMetaType),
  storageHtml: optionalTextSchema.meta({
    title: "Storage HTML",
    description: "Optional replacement Confluence storage-format HTML body.",
    toolDescription: "Optional replacement storage-format HTML.",
  } satisfies InputSchemaMetaType),
  minorEdit: z.boolean().optional().nullable().meta({
    title: "Minor edit",
    description: "Whether the version update should be marked as a minor edit.",
    toolDescription: "Mark the update as minor.",
  } satisfies InputSchemaMetaType),
}).superRefine((input, ctx) => {
  const hasUpdate = [input.title, input.storageHtml].some((value) => value !== undefined && value !== null && value !== "");
  if (!hasUpdate) {
    ctx.addIssue({ code: "custom", message: "Provide a title or storageHtml to update." });
  }
});

export const spaceOutputSchema = z.object({
  id: z.number().optional().meta({ title: "Space ID" } satisfies OutputSchemaMetaType),
  key: z.string().meta({ title: "Space key" } satisfies OutputSchemaMetaType),
  name: z.string().meta({ title: "Name" } satisfies OutputSchemaMetaType),
  type: z.string().optional().meta({ title: "Type" } satisfies OutputSchemaMetaType),
  status: z.string().optional().meta({ title: "Status" } satisfies OutputSchemaMetaType),
  url: z.string().optional().meta({ title: "Web URL" } satisfies OutputSchemaMetaType),
});

export const pageOutputSchema = z.object({
  id: z.string().meta({ title: "Page ID" } satisfies OutputSchemaMetaType),
  title: z.string().meta({ title: "Title" } satisfies OutputSchemaMetaType),
  type: z.string().optional().meta({ title: "Type" } satisfies OutputSchemaMetaType),
  status: z.string().optional().meta({ title: "Status" } satisfies OutputSchemaMetaType),
  spaceKey: z.string().optional().meta({ title: "Space key" } satisfies OutputSchemaMetaType),
  versionNumber: z.number().int().optional().meta({ title: "Version" } satisfies OutputSchemaMetaType),
  url: z.string().optional().meta({ title: "Web URL" } satisfies OutputSchemaMetaType),
  bodyStorage: z.string().optional().meta({ title: "Storage body" } satisfies OutputSchemaMetaType),
});

export const listSpacesOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  returnedCount: z.number().int().nonnegative().meta({ title: "Returned count" } satisfies OutputSchemaMetaType),
  spaces: z.array(spaceOutputSchema).meta({ title: "Spaces" } satisfies OutputSchemaMetaType),
});

export const pageListOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  returnedCount: z.number().int().nonnegative().meta({ title: "Returned count" } satisfies OutputSchemaMetaType),
  pages: z.array(pageOutputSchema).meta({ title: "Pages" } satisfies OutputSchemaMetaType),
});

export const pageActionOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  page: pageOutputSchema,
});

export type ConfluenceSecrets = z.output<typeof confluenceSecretSchema>;
export type ListSpacesInput = z.output<typeof listSpacesInputSchema>;
export type SearchPagesInput = z.output<typeof searchPagesInputSchema>;
export type GetPageInput = z.output<typeof getPageInputSchema>;
export type CreatePageInput = z.output<typeof createPageInputSchema>;
export type UpdatePageInput = z.output<typeof updatePageInputSchema>;
export type SpaceOutput = z.output<typeof spaceOutputSchema>;
export type PageOutput = z.output<typeof pageOutputSchema>;
export type ListSpacesOutput = z.output<typeof listSpacesOutputSchema>;
export type PageListOutput = z.output<typeof pageListOutputSchema>;
export type PageActionOutput = z.output<typeof pageActionOutputSchema>;
