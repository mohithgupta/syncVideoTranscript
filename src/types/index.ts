export interface Word {
  text: string;
  start: number;
  end: number;
  type: 'word' | 'punctuation' | 'space';
}

export interface Transcript {
  text: string;
  words: Word[];
}

export interface VideoMetadata {
  src: string;
  duration: number;
  width: number;
  height: number;
  backgroundSrc: string;
}
