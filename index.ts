import { createToolHandler, defineToolSet } from "@fastgpt-plugin/sdk-factory";
import { createPage, getPage, listSpaces, searchPages, updatePage } from "./src/operations";
import {
  confluenceSecretSchema,
  createPageInputSchema,
  getPageInputSchema,
  listSpacesInputSchema,
  listSpacesOutputSchema,
  pageActionOutputSchema,
  pageListOutputSchema,
  searchPagesInputSchema,
  updatePageInputSchema,
  type ConfluenceSecrets,
} from "./src/schemas";

function getSecrets(secrets: ConfluenceSecrets | undefined): ConfluenceSecrets {
  if (!secrets?.siteUrl?.trim()) {
    throw new Error("Confluence siteUrl secret is required");
  }
  if (!secrets?.email?.trim()) {
    throw new Error("Confluence email secret is required");
  }
  if (!secrets?.apiToken?.trim()) {
    throw new Error("Confluence apiToken secret is required");
  }
  return {
    siteUrl: secrets.siteUrl,
    email: secrets.email,
    apiToken: secrets.apiToken,
  };
}

const listSpacesHandler = createToolHandler({
  inputSchema: listSpacesInputSchema,
  outputSchema: listSpacesOutputSchema,
  secretSchema: confluenceSecretSchema,
  handler: async (input, ctx) => listSpaces({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const searchPagesHandler = createToolHandler({
  inputSchema: searchPagesInputSchema,
  outputSchema: pageListOutputSchema,
  secretSchema: confluenceSecretSchema,
  handler: async (input, ctx) => searchPages({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const getPageHandler = createToolHandler({
  inputSchema: getPageInputSchema,
  outputSchema: pageActionOutputSchema,
  secretSchema: confluenceSecretSchema,
  handler: async (input, ctx) => getPage({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const createPageHandler = createToolHandler({
  inputSchema: createPageInputSchema,
  outputSchema: pageActionOutputSchema,
  secretSchema: confluenceSecretSchema,
  handler: async (input, ctx) => createPage({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const updatePageHandler = createToolHandler({
  inputSchema: updatePageInputSchema,
  outputSchema: pageActionOutputSchema,
  secretSchema: confluenceSecretSchema,
  handler: async (input, ctx) => updatePage({
    ...input,
    ...getSecrets(ctx.secrets),
  }),
});

const toolSet = defineToolSet({
  manifest: {
    pluginId: "confluence",
    name: {
      en: "Confluence",
      "zh-CN": "Confluence 知识库",
    },
    description: {
      en: "Search, read, create, and update Confluence Cloud spaces and pages.",
      "zh-CN": "搜索、读取、创建和更新 Confluence Cloud 空间与页面。",
    },
    version: "0.1.0",
    versionDescription: {
      en: "Initial version with space listing, CQL page search, page reading, page creation, and page updates.",
      "zh-CN": "初始版本，支持空间列表、CQL 页面搜索、页面读取、页面创建和页面更新。",
    },
    toolDescription:
      "Confluence Cloud toolset for space and page workflows. Uses Confluence REST APIs at the configured HTTPS *.atlassian.net site and rejects arbitrary endpoint overrides. Requires Atlassian email plus API token secrets.",
    tutorialUrl: "https://developer.atlassian.com/cloud/confluence/rest/v1/intro/",
    tags: ["tools", "productivity"],
    permission: [],
  },
  secretSchema: confluenceSecretSchema,
  children: [
    {
      id: "listSpaces",
      name: {
        en: "List Spaces",
        "zh-CN": "列出空间",
      },
      description: {
        en: "List Confluence spaces visible to the authenticated account.",
        "zh-CN": "列出当前账号可见的 Confluence 空间。",
      },
      toolDescription: "List Confluence spaces with optional key/name filtering.",
      handler: listSpacesHandler,
    },
    {
      id: "searchPages",
      name: {
        en: "Search Pages",
        "zh-CN": "搜索页面",
      },
      description: {
        en: "Search Confluence pages with CQL and return page summaries.",
        "zh-CN": "使用 CQL 搜索 Confluence 页面并返回页面摘要。",
      },
      toolDescription: "Run a Confluence CQL search and return normalized page summaries.",
      handler: searchPagesHandler,
    },
    {
      id: "getPage",
      name: {
        en: "Get Page",
        "zh-CN": "读取页面",
      },
      description: {
        en: "Read a Confluence page by content ID, optionally including storage-format HTML.",
        "zh-CN": "按内容 ID 读取 Confluence 页面，并可包含 storage 格式 HTML。",
      },
      toolDescription: "Fetch a Confluence page by content ID with optional storage body content.",
      handler: getPageHandler,
    },
    {
      id: "createPage",
      name: {
        en: "Create Page",
        "zh-CN": "创建页面",
      },
      description: {
        en: "Create a Confluence page in a space or under a parent page.",
        "zh-CN": "在空间中或父页面下创建 Confluence 页面。",
      },
      toolDescription: "Create a Confluence page using storage-format HTML and optional parent page ID.",
      handler: createPageHandler,
    },
    {
      id: "updatePage",
      name: {
        en: "Update Page",
        "zh-CN": "更新页面",
      },
      description: {
        en: "Update a Confluence page title or storage-format body while automatically incrementing the page version.",
        "zh-CN": "更新 Confluence 页面标题或 storage 格式正文，并自动递增页面版本。",
      },
      toolDescription: "Update a Confluence page title/body; the tool reads the current version first and submits version+1.",
      handler: updatePageHandler,
    },
  ],
});

export default toolSet;
