import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeConfluenceSiteUrl } from "../src/client";
import { createPage, getPage, listSpaces, searchPages, updatePage } from "../src/operations";
import { updatePageInputSchema } from "../src/schemas";

const auth = {
  siteUrl: "https://example.atlassian.net",
  email: "agent@example.com",
  apiToken: "unit-token",
};

const spaceBody = {
  id: 42,
  key: "ENG",
  name: "Engineering",
  type: "global",
  status: "current",
  _links: { webui: "/spaces/ENG" },
};

const pageBody = {
  id: "12345",
  type: "page",
  status: "current",
  title: "Runbook",
  space: { key: "ENG" },
  version: { number: 3 },
  body: { storage: { value: "<p>Deploy steps</p>", representation: "storage" } },
  _links: { webui: "/spaces/ENG/pages/12345/Runbook" },
};

describe("Confluence operations", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates Atlassian Cloud site URLs", () => {
    expect(normalizeConfluenceSiteUrl("example.atlassian.net/wiki")).toBe("https://example.atlassian.net");
    expect(() => normalizeConfluenceSiteUrl("http://example.atlassian.net")).toThrow(/HTTPS/);
    expect(() => normalizeConfluenceSiteUrl("https://evil.example.com")).toThrow(/atlassian\.net/);
  });

  it("lists spaces using the configured Atlassian Cloud host", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ results: [spaceBody] }));
    vi.stubGlobal("fetch", fetchMock);

    const output = await listSpaces({ query: "eng", limit: 10, ...auth });

    expect(output).toMatchObject({
      success: true,
      returnedCount: 1,
      spaces: [{ key: "ENG", name: "Engineering", url: "https://example.atlassian.net/spaces/ENG" }],
    });
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.origin).toBe("https://example.atlassian.net");
    expect(url.pathname).toBe("/wiki/rest/api/space");
    expect(url.searchParams.get("limit")).toBe("10");
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect((request.headers as Record<string, string>).authorization).toMatch(/^Basic /);
  });

  it("searches pages with CQL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ results: [pageBody] }));
    vi.stubGlobal("fetch", fetchMock);

    const output = await searchPages({ cql: "type=page AND space=ENG", limit: 5, ...auth });

    expect(output.pages[0]).toMatchObject({ id: "12345", title: "Runbook", spaceKey: "ENG", versionNumber: 3 });
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/wiki/rest/api/content/search");
    expect(url.searchParams.get("cql")).toBe("type=page AND space=ENG");
    expect(url.searchParams.get("expand")).toBe("space,version");
  });

  it("reads a page with storage body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(pageBody));
    vi.stubGlobal("fetch", fetchMock);

    const output = await getPage({ pageId: "12345", includeBody: true, ...auth });

    expect(output.page.bodyStorage).toBe("<p>Deploy steps</p>");
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/wiki/rest/api/content/12345");
    expect(url.searchParams.get("expand")).toBe("space,version,body.storage");
  });

  it("creates a child page with storage-format HTML", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ...pageBody, id: "67890", title: "New Page", version: { number: 1 } }));
    vi.stubGlobal("fetch", fetchMock);

    const output = await createPage({ spaceKey: "ENG", title: "New Page", storageHtml: "<p>Hello</p>", parentPageId: "12345", ...auth });

    expect(output.page).toMatchObject({ id: "67890", title: "New Page", versionNumber: 1 });
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(request.method).toBe("POST");
    const body = JSON.parse(String(request.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      type: "page",
      title: "New Page",
      space: { key: "ENG" },
      ancestors: [{ id: "12345" }],
      body: { storage: { value: "<p>Hello</p>", representation: "storage" } },
    });
  });

  it("updates pages by reading the current version first", async () => {
    expect(() => updatePageInputSchema.parse({ pageId: "12345" })).toThrow(/title or storageHtml/);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(pageBody))
      .mockResolvedValueOnce(jsonResponse({ ...pageBody, title: "Updated Runbook", version: { number: 4 }, body: { storage: { value: "<p>Updated</p>" } } }));
    vi.stubGlobal("fetch", fetchMock);

    const output = await updatePage({ pageId: "12345", title: "Updated Runbook", storageHtml: "<p>Updated</p>", minorEdit: true, ...auth });

    expect(output.page).toMatchObject({ title: "Updated Runbook", versionNumber: 4, bodyStorage: "<p>Updated</p>" });
    const request = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(request.method).toBe("PUT");
    const body = JSON.parse(String(request.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      id: "12345",
      title: "Updated Runbook",
      space: { key: "ENG" },
      version: { number: 4, minorEdit: true },
      body: { storage: { value: "<p>Updated</p>", representation: "storage" } },
    });
  });

  it("surfaces Confluence API errors without leaking request URLs", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("permission denied", { status: 403, statusText: "Forbidden" })));

    await expect(searchPages({ cql: "type=page", ...auth })).rejects.toThrow("Confluence request failed (403 Forbidden): permission denied");
  });
});

function jsonResponse(body: unknown, status = 200, statusText = "OK"): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { "content-type": "application/json" },
  });
}
