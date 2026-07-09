import { confluenceRequest, normalizeConfluenceSiteUrl, type ConfluenceAuth } from "./client";
import type {
  CreatePageInput,
  GetPageInput,
  ListSpacesInput,
  ListSpacesOutput,
  PageActionOutput,
  PageListOutput,
  PageOutput,
  SearchPagesInput,
  SpaceOutput,
  UpdatePageInput,
} from "./schemas";

export async function listSpaces(input: ListSpacesInput & ConfluenceAuth): Promise<ListSpacesOutput> {
  const body = await confluenceRequest("/wiki/rest/api/space", authFromInput(input), {
    query: {
      limit: input.limit ?? 25,
      spaceKey: input.query,
    },
  });
  let spaces = normalizeSpaces(body, input.siteUrl).slice(0, input.limit ?? 25);
  if (input.query) {
    const query = input.query.toLowerCase();
    spaces = spaces.filter((space) => space.key.toLowerCase().includes(query) || space.name.toLowerCase().includes(query));
  }
  return {
    success: true,
    returnedCount: spaces.length,
    spaces,
  };
}

export async function searchPages(input: SearchPagesInput & ConfluenceAuth): Promise<PageListOutput> {
  const body = await confluenceRequest("/wiki/rest/api/content/search", authFromInput(input), {
    query: {
      cql: input.cql,
      limit: input.limit ?? 25,
      expand: "space,version",
    },
  });
  const pages = normalizePages(body, input.siteUrl).slice(0, input.limit ?? 25);
  return {
    success: true,
    returnedCount: pages.length,
    pages,
  };
}

export async function getPage(input: GetPageInput & ConfluenceAuth): Promise<PageActionOutput> {
  const body = await confluenceRequest(`/wiki/rest/api/content/${encodePathSegment(input.pageId)}`, authFromInput(input), {
    query: {
      expand: input.includeBody === false ? "space,version" : "space,version,body.storage",
    },
  });
  return {
    success: true,
    page: normalizePage(body, input.siteUrl),
  };
}

export async function createPage(input: CreatePageInput & ConfluenceAuth): Promise<PageActionOutput> {
  const body = await confluenceRequest("/wiki/rest/api/content", authFromInput(input), {
    method: "POST",
    body: {
      type: "page",
      title: input.title,
      space: { key: input.spaceKey },
      ancestors: input.parentPageId ? [{ id: input.parentPageId }] : undefined,
      body: {
        storage: {
          value: input.storageHtml,
          representation: "storage",
        },
      },
    },
  });
  return {
    success: true,
    page: normalizePage(body, input.siteUrl),
  };
}

export async function updatePage(input: UpdatePageInput & ConfluenceAuth): Promise<PageActionOutput> {
  const auth = authFromInput(input);
  const current = await confluenceRequest(`/wiki/rest/api/content/${encodePathSegment(input.pageId)}`, auth, {
    query: {
      expand: "space,version,body.storage",
    },
  });
  const currentPage = normalizePage(current, input.siteUrl);
  const currentRaw = asRecord(current);
  const space = asRecord(currentRaw.space);
  const nextVersion = (currentPage.versionNumber ?? 0) + 1;
  const spaceKey = currentPage.spaceKey ?? stringValue(space.key);
  if (!spaceKey) {
    throw new Error("Unable to determine Confluence space key for page update");
  }

  const updated = await confluenceRequest(`/wiki/rest/api/content/${encodePathSegment(input.pageId)}`, auth, {
    method: "PUT",
    body: {
      id: input.pageId,
      type: currentPage.type ?? "page",
      title: input.title ?? currentPage.title,
      space: { key: spaceKey },
      version: {
        number: nextVersion,
        minorEdit: input.minorEdit ?? false,
      },
      body: {
        storage: {
          value: input.storageHtml ?? currentPage.bodyStorage ?? "",
          representation: "storage",
        },
      },
    },
  });
  return {
    success: true,
    page: normalizePage(updated, input.siteUrl),
  };
}

function authFromInput(input: ConfluenceAuth): ConfluenceAuth {
  return {
    siteUrl: input.siteUrl,
    email: input.email,
    apiToken: input.apiToken,
  };
}

function normalizeSpaces(value: unknown, siteUrl: string): SpaceOutput[] {
  const row = asRecord(value);
  const results = Array.isArray(row.results) ? row.results : Array.isArray(value) ? value : [];
  return results.map((item) => normalizeSpace(item, siteUrl)).filter((space) => space.key && space.name);
}

function normalizeSpace(value: unknown, siteUrl: string): SpaceOutput {
  const row = asRecord(value);
  const links = asRecord(row._links);
  const key = stringValue(row.key) ?? "";
  return {
    id: numberValue(row.id),
    key,
    name: stringValue(row.name) ?? "",
    type: stringValue(row.type),
    status: stringValue(row.status),
    url: buildWebUrl(siteUrl, stringValue(links.webui) ?? (key ? `/spaces/${encodeURIComponent(key)}` : undefined)),
  };
}

function normalizePages(value: unknown, siteUrl: string): PageOutput[] {
  const row = asRecord(value);
  const results = Array.isArray(row.results) ? row.results : Array.isArray(value) ? value : [];
  return results.map((item) => normalizePage(item, siteUrl)).filter((page) => page.id && page.title);
}

function normalizePage(value: unknown, siteUrl: string): PageOutput {
  const row = asRecord(value);
  const links = asRecord(row._links);
  const space = asRecord(row.space);
  const version = asRecord(row.version);
  const body = asRecord(row.body);
  const storage = asRecord(body.storage);
  return {
    id: stringValue(row.id) ?? "",
    title: stringValue(row.title) ?? "",
    type: stringValue(row.type),
    status: stringValue(row.status),
    spaceKey: stringValue(space.key),
    versionNumber: numberValue(version.number),
    url: buildWebUrl(siteUrl, stringValue(links.webui)),
    bodyStorage: stringValue(storage.value),
  };
}

function buildWebUrl(siteUrl: string, webui: string | undefined): string | undefined {
  if (!webui) return undefined;
  if (/^https?:\/\//i.test(webui)) return webui;
  return `${normalizeConfluenceSiteUrl(siteUrl)}${webui.startsWith("/") ? webui : `/${webui}`}`;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
