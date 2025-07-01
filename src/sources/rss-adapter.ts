// sources/rss-adapter.ts — RSS feed parser (built-in, no external deps)

import type { SourceAdapter } from "./types.js";
import type { RawArticle } from "../shared/types.js";
import { config } from "../config.js";
import { Throttle } from "../shared/utils.js";

const throttle = new Throttle(4, 200);

export class RSSAdapter implements SourceAdapter {
  id = "rss";
  name = "RSS Feeds";
  enabled = true;

  async collect(): Promise<RawArticle[]> {
    const articles: RawArticle[] = [];

    const promises = config.rssFeeds.map(url => this.fetchFeed(url));
    const results = await Promise.allSettled(promises);

    for (const result of results) {
      if (result.status === "fulfilled") {
        articles.push(...result.value);
      }
    }

    return articles;
  }

  private async fetchFeed(feedUrl: string): Promise<RawArticle[]> {
    await throttle.acquire();
    try {
      const res = await fetch(feedUrl, {
        headers: {
          "User-Agent": "IntelHub/1.0 RSS Reader",
          "Accept": "application/rss+xml, application/xml, text/xml, application/atom+xml",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) return [];

      const xml = await res.text();
      return this.parseXML(xml, feedUrl);
    } catch {
      return [];
    } finally {
      throttle.release();
    }
  }

  private parseXML(xml: string, feedUrl: string): RawArticle[] {
    const articles: RawArticle[] = [];
    const sourceName = this.extractSourceName(feedUrl);

    // Parse RSS <item> elements
    const itemRegex = /<item[\s>][\s\S]*?<\/item>/gi;
    const items = xml.match(itemRegex) || [];

    // Parse Atom <entry> elements
    const entryRegex = /<entry[\s>][\s\S]*?<\/entry>/gi;
    const entries = xml.match(entryRegex) || [];

    const allItems = [...items, ...entries];

    for (const item of allItems.slice(0, 20)) {
      const title = this.extractTag(item, "title");
      const link = this.extractLink(item);
      const description = this.extractTag(item, "description") || this.extractTag(item, "summary") || this.extractTag(item, "content");
      const pubDate = this.extractTag(item, "pubDate") || this.extractTag(item, "published") || this.extractTag(item, "updated");
      const author = this.extractTag(item, "author") || this.extractTag(item, "dc:creator");

      if (!title || !link) continue;

      articles.push({
        title: this.stripCDATA(title),
        url: link,
        snippet: this.stripHTML(this.stripCDATA(description || "")).slice(0, 400),
        source: sourceName,
        sourceAdapter: this.id,
        publishedAt: pubDate ? this.parseDate(pubDate) : undefined,
        author: author ? this.stripCDATA(author) : undefined,
      });
    }

    return articles;
  }

  private extractTag(xml: string, tag: string): string | null {
    // Try with namespace prefix
    const regex = new RegExp(`<(?:\\w+:)?${tag}[^>]*>([\\s\\S]*?)<\\/(?:\\w+:)?${tag}>`, "i");
    const match = xml.match(regex);
    return match ? match[1].trim() : null;
  }

  private extractLink(item: string): string {
    // RSS: <link>url</link>
    const linkContent = this.extractTag(item, "link");
    if (linkContent && linkContent.startsWith("http")) return linkContent;

    // Atom: <link href="url" />
    const hrefMatch = item.match(/<link[^>]+href=["']([^"']+)["']/i);
    if (hrefMatch) return hrefMatch[1];

    // Fallback: <guid> with isPermaLink
    const guid = this.extractTag(item, "guid");
    if (guid && guid.startsWith("http")) return guid;

    return linkContent || "";
  }

  private stripCDATA(text: string): string {
    return text.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "").trim();
  }

  private stripHTML(text: string): string {
    return text
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  private extractSourceName(url: string): string {
    try {
      const hostname = new URL(url).hostname.replace("www.", "").replace("feeds.", "").replace("rss.", "");
      // Map known hosts to friendly names
      const names: Record<string, string> = {
        "techcrunch.com": "TechCrunch",
        "reuters.com": "Reuters",
        "coindesk.com": "CoinDesk",
        "arxiv.org": "ArXiv",
        "arstechnica.com": "Ars Technica",
        "theverge.com": "The Verge",
      };
      return names[hostname] || hostname;
    } catch {
      return "RSS";
    }
  }

  private parseDate(dateStr: string): string | undefined {
    try {
      const d = new Date(dateStr);
      return isNaN(d.getTime()) ? undefined : d.toISOString();
    } catch {
      return undefined;
    }
  }
}
