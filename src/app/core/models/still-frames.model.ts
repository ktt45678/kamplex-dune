export interface StillFrame {
  time: number;
  url: string;
  placeholder?: string;
}

export interface StillFrames {
  thumbs: StillFrame[];
}
