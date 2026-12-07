export type PromptCategory = "writing" | "coding" | "planning" | "general";

export interface PromptTemplate {
  id: string;
  title: string;
  description: string;
  content: string;
  category: PromptCategory;
  updatedAt: string;
  sample?: boolean;
}
