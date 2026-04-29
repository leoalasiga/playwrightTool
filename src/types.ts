export type RecordedActionType = 'goto' | 'click' | 'fill' | 'select' | 'check' | 'uncheck';

export interface RecordedAction {
  type: RecordedActionType;
  url?: string;
  selector?: string;
  value?: string;
  timestamp: number;
}

export interface RecorderOptions {
  url: string;
  output: string;
  headless: boolean;
}
