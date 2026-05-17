import { useEffect, useRef, useCallback, useMemo, Fragment } from 'react';
import type { RefObject } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { usePlayerStore } from '../../store/usePlayerStore';
import styles from './TranscriptPanel.module.css';

/** Milliseconds after a manual scroll before auto-scroll resumes. */
const SCROLL_RESUME_DELAY = 4000;

/** Group word indices into sentence chunks (split at sentence-ending punctuation). */
function buildSentenceChunks(words: { text: string }[]): number[][] {
  const chunks: number[][] = [];
  let current: number[] = [];
  for (let i = 0; i < words.length; i++) {
    current.push(i);
    // Split after sentence-ending punctuation
    const text = words[i]!.text;
    if (/[.!?]$/.test(text)) {
      chunks.push(current);
      current = [];
    }
  }
  // Remaining words that didn't end with punctuation
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

interface TranscriptPanelProps {
  videoRef: RefObject<HTMLVideoElement | null>;
}

export function TranscriptPanel({ videoRef }: TranscriptPanelProps) {
  const transcript = usePlayerStore((s) => s.transcript);
  const activeWordIndex = usePlayerStore((s) => s.activeWordIndex);
  const skippedWordIndices = usePlayerStore((s) => s.skippedWordIndices);
  const selectedWordRange = usePlayerStore((s) => s.selectedWordRange);
  const skipSelectedWords = usePlayerStore((s) => s.skipSelectedWords);
  const unskipSelectedWords = usePlayerStore((s) => s.unskipSelectedWords);
  const setSelectedWordRange = usePlayerStore((s) => s.setSelectedWordRange);
  const setActiveWordIndex = usePlayerStore((s) => s.setActiveWordIndex);
  const undo = usePlayerStore((s) => s.undo);
  const redo = usePlayerStore((s) => s.redo);
  const skipHistoryIndex = usePlayerStore((s) => s.skipHistoryIndex);
  const skipHistoryLength = usePlayerStore((s) => s.skipHistory.length);

  const containerRef = useRef<HTMLDivElement>(null);
  const mouseDownPos = useRef<{ x: number; y: number } | null>(null);
  const userScrolledAt = useRef<number>(0);
  const isAutoScrolling = useRef(false);

  // Group words into sentence-based chunks for virtualization
  const chunks = useMemo(() => {
    if (!transcript) return [];
    return buildSentenceChunks(transcript.words);
  }, [transcript]);

  // Map from word index → chunk index for auto-scroll
  const wordToChunk = useMemo(() => {
    const map = new Map<number, number>();
    chunks.forEach((chunk, chunkIdx) => {
      for (const wordIdx of chunk) {
        map.set(wordIdx, chunkIdx);
      }
    });
    return map;
  }, [chunks]);

  const virtualizer = useVirtualizer({
    count: chunks.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 48,
    overscan: 5,
  });

  // Detect user-initiated scrolls (vs auto-scroll) and suppress auto-scroll temporarily
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      if (!isAutoScrolling.current) {
        userScrolledAt.current = Date.now();
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  // Auto-scroll active word's chunk into view (centered), unless user recently scrolled
  useEffect(() => {
    if (activeWordIndex >= 0) {
      const chunkIdx = wordToChunk.get(activeWordIndex);
      if (chunkIdx !== undefined) {
        const timeSinceUserScroll = Date.now() - userScrolledAt.current;
        if (timeSinceUserScroll < SCROLL_RESUME_DELAY) return; // user is browsing, don't interrupt

        isAutoScrolling.current = true;
        virtualizer.scrollToIndex(chunkIdx, { align: 'center', behavior: 'smooth' });
        // Reset flag after scroll animation completes
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            isAutoScrolling.current = false;
          });
        });
      }
    }
  }, [activeWordIndex, wordToChunk, virtualizer]);

  // Check for text selection (handles double-click, triple-click, and drag selection)
  const checkSelection = useCallback(() => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      setSelectedWordRange(null);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const range = selection.getRangeAt(0);
    const wordSpans = container.querySelectorAll('[data-word-index]');
    let minIdx = Infinity;
    let maxIdx = -Infinity;

    for (const span of wordSpans) {
      if (range.intersectsNode(span)) {
        const idx = parseInt((span as HTMLElement).dataset.wordIndex!, 10);
        if (idx < minIdx) minIdx = idx;
        if (idx > maxIdx) maxIdx = idx;
      }
    }

    if (minIdx <= maxIdx) {
      setSelectedWordRange([minIdx, maxIdx]);
    } else {
      setSelectedWordRange(null);
    }
  }, [setSelectedWordRange]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    mouseDownPos.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    const downPos = mouseDownPos.current;
    if (!downPos) return;

    const dx = Math.abs(e.clientX - downPos.x);
    const dy = Math.abs(e.clientY - downPos.y);
    const isClick = dx < 5 && dy < 5;

    const selection = window.getSelection();
    const hasTextSelection = selection && !selection.isCollapsed;

    if (hasTextSelection) {
      checkSelection();
    } else if (isClick) {
      const target = e.target as HTMLElement;
      const wordSpan = target.closest('[data-word-index]') as HTMLElement | null;
      if (!wordSpan) {
        setSelectedWordRange(null);
        mouseDownPos.current = null;
        return;
      }

      const index = parseInt(wordSpan.dataset.wordIndex!, 10);

      // Skipped words are not clickable (only selectable for unskip via range)
      if (skippedWordIndices.has(index)) {
        setSelectedWordRange(null);
      } else if (videoRef.current && transcript) {
        const word = transcript.words[index];
        if (word) {
          videoRef.current.currentTime = Math.max(0, word.start - 0.02);
          setActiveWordIndex(index);
        }
        setSelectedWordRange(null);
      }
    } else {
      setSelectedWordRange(null);
    }

    mouseDownPos.current = null;
  }, [skippedWordIndices, videoRef, transcript, setSelectedWordRange, setActiveWordIndex, checkSelection]);

  if (!transcript) return null;

  let selectionHasUnskipped = false;
  let selectionHasSkipped = false;
  if (selectedWordRange) {
    for (let i = selectedWordRange[0]; i <= selectedWordRange[1]; i++) {
      if (skippedWordIndices.has(i)) selectionHasSkipped = true;
      else selectionHasUnskipped = true;
      if (selectionHasSkipped && selectionHasUnskipped) break;
    }
  }

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <h3 className={styles.title}>Script</h3>
        <div className={styles.headerActions}>
          <button
            className={styles.undoRedoButton}
            onClick={undo}
            disabled={skipHistoryIndex <= 0}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            ↩
          </button>
          <button
            className={styles.undoRedoButton}
            onClick={redo}
            disabled={skipHistoryIndex >= skipHistoryLength - 1}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
          >
            ↪
          </button>
          <button
            className={`${styles.skipButton} ${selectedWordRange && selectionHasUnskipped ? styles.skipButtonVisible : ''}`}
            onClick={skipSelectedWords}
            tabIndex={selectedWordRange && selectionHasUnskipped ? 0 : -1}
          >
            <span className={styles.skipIcon}>✂</span> Skip
          </button>
          <button
            className={`${styles.skipButton} ${selectedWordRange && selectionHasSkipped ? styles.skipButtonVisible : ''}`}
            onClick={unskipSelectedWords}
            tabIndex={selectedWordRange && selectionHasSkipped ? 0 : -1}
          >
            ↩ Unskip
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        className={styles.transcript}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
      >
        <div
          style={{
            height: virtualizer.getTotalSize(),
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const wordIndices = chunks[virtualRow.index]!;
            return (
              <div
                key={virtualRow.index}
                ref={virtualizer.measureElement}
                data-index={virtualRow.index}
                className={styles.chunk}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                {wordIndices.map((wordIdx, i) => {
                  const word = transcript.words[wordIdx]!;

                  // Space tokens: render as plain text, not interactive
                  if (word.type === 'space') {
                    return <Fragment key={wordIdx}>{word.text}</Fragment>;
                  }
                  const isActive = wordIdx === activeWordIndex;
                  const isSkipped = skippedWordIndices.has(wordIdx);
                  const isSelected = selectedWordRange
                    ? wordIdx >= selectedWordRange[0] && wordIdx <= selectedWordRange[1]
                    : false;

                  let className = styles.word;
                  if (isActive) className += ` ${styles.active}`;
                  if (isSkipped) className += ` ${styles.skipped}`;
                  if (isSelected) className += ` ${styles.selected}`;

                  return (
                    <span
                      key={wordIdx}
                      data-word-index={wordIdx}
                      className={className}
                    >
                      {' '}{word.text}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
