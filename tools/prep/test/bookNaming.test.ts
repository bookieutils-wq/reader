import { describe, expect, it } from 'vitest';
import {
  applyCatalogOverride,
  bookIdFromPaths,
  languageFromPdfFilename,
  publicPdfPath,
  slugify,
  titleFromPdfFilename,
} from '../src/bookNaming.js';

describe('slugify', () => {
  it('slugifies class folders and titles', () => {
    expect(slugify('Class 8')).toBe('class-8');
    expect(slugify('Social Science')).toBe('social-science');
  });
});

describe('titleFromPdfFilename', () => {
  it('strips edition noise from textbook filenames', () => {
    expect(titleFromPdfFilename('English_2024_Edition.pdf')).toBe('English');
    expect(titleFromPdfFilename('Mathematics_English_2025_Edition.pdf')).toBe('Mathematics');
    expect(titleFromPdfFilename('Tamil_2025_Edition.pdf')).toBe('Tamil');
    expect(titleFromPdfFilename('Physical_Education-Tr.Resource_Book_English.pdf')).toBe(
      'Physical Education',
    );
  });
});

describe('languageFromPdfFilename', () => {
  it('detects Tamil books', () => {
    expect(languageFromPdfFilename('Tamil_2025_Edition.pdf')).toBe('ta-IN');
    expect(languageFromPdfFilename('English_2024_Edition.pdf')).toBe('en-IN');
  });
});

describe('bookIdFromPaths', () => {
  it('builds stable ids from class folder + pdf name', () => {
    expect(bookIdFromPaths('Class 8', 'English_2024_Edition.pdf')).toBe('class-8-english');
  });
});

describe('publicPdfPath', () => {
  it('url-encodes spaces in class folders', () => {
    expect(publicPdfPath('Class 8', 'English_2024_Edition.pdf')).toBe(
      '/books/Class%208/English_2024_Edition.pdf',
    );
  });
});

describe('applyCatalogOverride', () => {
  it('overrides metadata when provided', () => {
    const book = {
      classLabel: 'Class 8',
      pdfPath: '/tmp/x.pdf',
      pdfFilename: 'x.pdf',
      id: 'class-8-x',
      title: 'X',
      language: 'en-IN',
      publicPdfPath: '/books/Class%208/x.pdf',
    };
    expect(
      applyCatalogOverride(book, {
        pdf: 'Class 8/x.pdf',
        title: 'Custom Title',
        language: 'ta-IN',
      }),
    ).toMatchObject({ title: 'Custom Title', language: 'ta-IN', id: 'class-8-x' });
  });
});
