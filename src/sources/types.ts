// sources/types.ts — Source adapter interface and types

import type { RawArticle } from "../shared/types.js";

export interface SourceAdapter {
  id: string;
  name: string;
  enabled: boolean;

  /** Collect articles from this source. Returns raw unclassified articles. */
  collect(): Promise<RawArticle[]>;
}

export interface SearXNGResult {
  title: string;
  url: string;
  content: string;
  engine: string;
  publishedDate?: string;
}

export interface SearXNGResponse {
  query: string;
  results: SearXNGResult[];
}

export interface HNStory {
  objectID: string;
  title: string;
  url: string;
  author: string;
  points: number;
  num_comments: number;
  created_at: string;
  story_text?: string;
}

export interface HNSearchResponse {
  hits: HNStory[];
}

export interface RedditPost {
  data: {
    title: string;
    url: string;
    selftext: string;
    author: string;
    subreddit: string;
    score: number;
    num_comments: number;
    created_utc: number;
    permalink: string;
    is_self: boolean;
  };
}

export interface RedditListing {
  data: {
    children: RedditPost[];
  };
}

export interface RSSItem {
  title: string;
  link: string;
  description: string;
  pubDate?: string;
  author?: string;
}

export interface AlpacaNewsItem {
  id: number;
  headline: string;
  summary: string;
  author: string;
  url: string;
  source: string;
  symbols: string[];
  created_at: string;
  updated_at: string;
}

export interface NewsAPIArticle {
  title: string;
  description: string;
  url: string;
  source: { name: string };
  author: string | null;
  publishedAt: string;
  urlToImage: string | null;
}

export interface NewsAPIResponse {
  status: string;
  articles: NewsAPIArticle[];
}
