export const modelFavoritesKey = "omnidesk.model-favorites.v1";
export const defaultModelFavorites = ["mock/sonnet", "mock/gpt"];

export function readModelFavorites(): string[] {
  const raw = localStorage.getItem(modelFavoritesKey);
  if (raw === null) return [...defaultModelFavorites];
  if (raw.length > 100000) throw new Error("Invalid model favorites");
  const value: unknown = JSON.parse(raw);
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("modelIds" in value) ||
    !Array.isArray(value.modelIds) ||
    value.modelIds.length > 500 ||
    !value.modelIds.every(
      (id: unknown) =>
        typeof id === "string" && id.length > 0 && id.length <= 500,
    ) ||
    new Set(value.modelIds).size !== value.modelIds.length
  )
    throw new Error("Invalid model favorites");
  return value.modelIds;
}

export function saveModelFavorites(modelIds: string[]): void {
  localStorage.setItem(
    modelFavoritesKey,
    JSON.stringify({ version: 1, modelIds }),
  );
}
