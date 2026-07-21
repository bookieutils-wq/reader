import { useEffect, useMemo, useRef, useState } from 'react';
import type { HighlightMode, PreparedBook, RangeUnit } from '../../types/book';
import {
  loadPrefs,
  loadProgress,
  savePrefs,
  saveProgress,
  type ReaderView,
} from '../progress';
import type { SpeechEngine } from '../speech/SpeechEngine';
import { findUnitIndexAtWord, getUnitRanges } from '../units';

const MIN_RATE = 0.6;
const MAX_RATE = 1.2;
const RATE_STEP = 0.1;

function adjustRate(rate: number, delta: number): number {
  return Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round((rate + delta) * 10) / 10));
}

export function usePlayback(book: PreparedBook, engine: SpeechEngine) {
  const initialPrefs = useRef(loadPrefs()).current;
  const [mode, setModeState] = useState<HighlightMode>(initialPrefs.mode);
  const [rate, setRate] = useState(initialPrefs.rate);
  const [view, setView] = useState<ReaderView>(initialPrefs.view);
  const [showLabels, setShowLabels] = useState(initialPrefs.showLabels);
  const ranges = useMemo(() => getUnitRanges(book, mode), [book, mode]);
  const [unitIndex, setUnitIndex] = useState(() => {
    const progress = loadProgress(book.id);
    return progress
      ? findUnitIndexAtWord(getUnitRanges(book, initialPrefs.mode), progress.wordId)
      : 0;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);
  const utteranceIdRef = useRef(0);

  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      utteranceIdRef.current += 1;
      engine.cancel();
      setIsPlaying(false);
    };
  }, [book, engine]);

  const boundedIndex = Math.min(Math.max(unitIndex, 0), Math.max(ranges.length - 1, 0));
  const currentRange: RangeUnit | null = ranges[boundedIndex] ?? null;
  const currentWordId = currentRange?.startWordId ?? 0;
  const currentPage =
    currentRange?.page ??
    book.words.find((word) => word.id === currentWordId)?.page ??
    book.pages[0]?.pageNumber ??
    1;

  useEffect(() => {
    savePrefs({ mode, rate, view, showLabels });
  }, [mode, rate, view, showLabels]);

  useEffect(() => {
    if (!currentRange) return;
    saveProgress({
      bookId: book.id,
      wordId: currentRange.startWordId,
      updatedAt: Date.now(),
    });
  }, [book.id, currentRange]);

  function speakUnit(index: number, units: RangeUnit[] = ranges): void {
    const range = units[index];
    if (!range) {
      utteranceIdRef.current += 1;
      engine.cancel();
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }

    const utteranceId = ++utteranceIdRef.current;
    engine.cancel();
    engine.speak({
      text: range.text,
      lang: book.language,
      rate,
      onEnd: () => {
        if (!isPlayingRef.current || utteranceId !== utteranceIdRef.current) return;
        const nextIndex = index + 1;
        if (nextIndex >= units.length) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          return;
        }
        setUnitIndex(nextIndex);
        speakUnit(nextIndex, units);
      },
    });
  }

  function play(): void {
    if (!currentRange) return;
    isPlayingRef.current = true;
    setIsPlaying(true);
    speakUnit(boundedIndex);
  }

  function pause(): void {
    isPlayingRef.current = false;
    setIsPlaying(false);
    utteranceIdRef.current += 1;
    engine.cancel();
  }

  function moveTo(index: number): void {
    const nextIndex = Math.min(Math.max(index, 0), Math.max(ranges.length - 1, 0));
    setUnitIndex(nextIndex);
    if (isPlayingRef.current) speakUnit(nextIndex);
  }

  function next(): void {
    moveTo(boundedIndex + 1);
  }

  function prev(): void {
    moveTo(boundedIndex - 1);
  }

  function jumpToWordId(wordId: number): void {
    moveTo(findUnitIndexAtWord(ranges, wordId));
  }

  function goToPage(pageNumber: number): void {
    const firstPage = book.pages[0]?.pageNumber ?? 1;
    const lastPage = book.pages[book.pages.length - 1]?.pageNumber ?? 1;
    const targetPage = Math.min(Math.max(pageNumber, firstPage), lastPage);

    const rangeIndex = ranges.findIndex((range) => range.page === targetPage);
    if (rangeIndex >= 0) {
      moveTo(rangeIndex);
      return;
    }

    const firstWord =
      book.words.find((word) => word.page >= targetPage) ??
      book.words[book.words.length - 1];
    if (!firstWord) return;
    jumpToWordId(firstWord.id);
  }

  function setMode(nextMode: HighlightMode): void {
    const nextRanges = getUnitRanges(book, nextMode);
    const nextIndex = findUnitIndexAtWord(nextRanges, currentWordId);
    setModeState(nextMode);
    setUnitIndex(nextIndex);
    if (isPlayingRef.current) speakUnit(nextIndex, nextRanges);
  }

  function slower(): void {
    setRate((value) => adjustRate(value, -RATE_STEP));
  }

  function faster(): void {
    setRate((value) => adjustRate(value, RATE_STEP));
  }

  return {
    mode,
    setMode,
    rate,
    slower,
    faster,
    view,
    setView,
    showLabels,
    setShowLabels,
    unitIndex: boundedIndex,
    currentRange,
    currentWordId,
    currentPage,
    pageCount: book.pages.length,
    isPlaying,
    play,
    pause,
    next,
    prev,
    jumpToWordId,
    goToPage,
  };
}
