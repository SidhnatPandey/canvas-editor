import type { CanvasElement } from "./editor";

export type DesignArchetype =
  | "split_editorial"
  | "framed_card"
  | "bold_minimalist";

export interface CanvasDocument {
  width: number;
  height: number;
  elements: CanvasElement[];
}

export interface SuggestionRequest {
  canvas: CanvasDocument;
  instruction?: string | null;
}

export interface DesignSuggestion {
  id: string;
  title: string;
  archetype: DesignArchetype;
  description: string;
  elements: CanvasElement[];
}

export interface SuggestionResponse {
  suggestions: DesignSuggestion[];
}
