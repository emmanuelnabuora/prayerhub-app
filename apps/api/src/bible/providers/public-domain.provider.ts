import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';
import { BibleProvider, BibleBook, BibleChapterRef, BiblePassage } from '../bible-provider.interface';
import { CANONICAL_BOOKS } from '../books';

const ONLY_CHAPTER_VERSES: Record<string, number> = { OBA: 21, PHM: 25, '2JN': 13, '3JN': 14, JUD: 25 };

// Zero-config default: bible-api.com serves public-domain translations (KJV, WEB,
// ASV, etc.) with no API key required, which is why this is the safe out-of-the-box
// provider for local development. Swap to ApiBibleProvider for licensed
// translations in production — see BibleProviderFactory.
@Injectable()
export class PublicDomainBibleProvider implements BibleProvider {
  readonly translationId = 'kjv';
  readonly translationName = 'King James Version (public domain)';
  private readonly baseUrl = 'https://bible-api.com';
  private readonly saved = new Map<string, BiblePassage>();

  // bible-api.com doesn't expose a book-list endpoint; we ship the 66-book canon
  // statically since it never changes.
  async listBooks(): Promise<BibleBook[]> {
    return CANONICAL_BOOKS;
  }

  async getChapter(ref: BibleChapterRef): Promise<BiblePassage> {
    const book = CANONICAL_BOOKS.find((b) => b.id === ref.bookId);
    if (!book || !Number.isInteger(ref.chapter) || ref.chapter < 1 || ref.chapter > book.chapters!) {
      throw new NotFoundException('That chapter does not exist');
    }
    // For a book with one chapter, bible-api.com reads "Jude 1" as verse 1.
    const lastVerse = ONLY_CHAPTER_VERSES[book.id];
    return this.fetchPassage(`${book.name} ${ref.chapter}${lastVerse ? `:1-${lastVerse}` : ''}`);
  }

  async getVerses(bookId: string, chapter: number, verseStart: number, verseEnd?: number): Promise<BiblePassage> {
    const bookName = CANONICAL_BOOKS.find((b) => b.id === bookId)?.name ?? bookId;
    const range = verseEnd && verseEnd !== verseStart ? `${verseStart}-${verseEnd}` : `${verseStart}`;
    return this.fetchPassage(`${bookName} ${chapter}:${range}`);
  }

  // The text never changes and bible-api.com limits how often it can be asked, so
  // each passage is only fetched once while this server is running.
  private async fetchPassage(reference: string): Promise<BiblePassage> {
    const saved = this.saved.get(reference);
    if (saved) return saved;
    let data: any;
    try {
      ({ data } = await axios.get(`${this.baseUrl}/${encodeURIComponent(reference)}`, { params: { translation: 'kjv' }, timeout: 10_000 }));
    } catch {
      throw new ServiceUnavailableException('The Bible text is not available right now. Please try again.');
    }
    const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
    const passage: BiblePassage = {
      reference: data.reference,
      text: tidy(data.text),
      translation: this.translationId,
      copyright: 'Public domain',
      verses: (data.verses ?? []).map((v: any) => ({ verse: v.verse, text: tidy(v.text) })),
    };
    if (this.saved.size > 3000) this.saved.clear();
    this.saved.set(reference, passage);
    return passage;
  }

  async search(query: string): Promise<BiblePassage[]> {
    // bible-api.com has no full-text search endpoint; a licensed provider (API.Bible)
    // does. This is a deliberate gap documented in docs/10-SPRINT-5.md rather than a
    // fake implementation — search degrades to "not available" on the public-domain
    // path and the UI should treat an empty array as "try again with a reference".
    return [];
  }
}
