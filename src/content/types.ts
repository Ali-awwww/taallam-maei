export interface LetterItem {
  id: string;
  letter: string;
  word: string;
  image: string;
  audioLetter: string;
  audioWord: string;
}

export interface NumberItem {
  id: string;
  value: number;
  name: string;
  countWord: string;
  image: string;
  audioName: string;
}

export interface ColorItem {
  id: string;
  name: string;
  hex: string;
  audio: string;
}

export interface AnimalItem {
  id: string;
  name: string;
  image: string;
  audio: string;
}

export interface Ayah {
  number: number;
  text: string;
  audio: string;
}

export interface SurahItem {
  id: string;
  number: number;
  name: string;
  ayahs: Ayah[];
}
