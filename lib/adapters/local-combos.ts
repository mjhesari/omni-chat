import type { ComboDraft, ComboErrors, ComboRecord } from "@/lib/types/combo";
import { prototypeWorkspace } from "./prototype";
const mockCombos = prototypeWorkspace.listBaseCombos();
const mockModels = prototypeWorkspace.listModels();

export const localCombosKey = "omnidesk.combo-prototypes.v1";
const prototypeStrategies = ["", "fallback", "priority", "round-robin"];

export function validateComboDraft(
  draft: ComboDraft,
  records: ComboRecord[],
  editingId?: string,
): ComboErrors {
  const errors: ComboErrors = {};
  if (!draft.name.trim() || draft.name.trim().length > 80)
    errors.name = "نام کامبو باید بین ۱ و ۸۰ نویسه باشد.";
  else if (
    records.some(
      (combo) =>
        combo.id !== editingId &&
        combo.name.trim().toLocaleLowerCase() ===
          draft.name.trim().toLocaleLowerCase(),
    )
  )
    errors.name = "یک کامبو با همین نام وجود دارد؛ نام دیگری انتخاب کنید.";
  if (draft.description.length > 1000)
    errors.description = "توضیح حداکثر ۱۰۰۰ نویسه باشد.";
  if (!prototypeStrategies.includes(draft.strategy))
    errors.strategy = "برای این فرم، یک استراتژی نمونه یا نامشخص انتخاب کنید.";
  if (
    !draft.modelRefs.length ||
    draft.modelRefs.length > 6 ||
    new Set(draft.modelRefs).size !== draft.modelRefs.length ||
    !draft.modelRefs.every((id) => mockModels.some((model) => model.id === id))
  )
    errors.modelRefs = "بین ۱ تا ۶ مدلِ متمایز از فهرست نمونه انتخاب کنید.";
  if (!["available", "unavailable", "unknown"].includes(draft.status))
    errors.status = "وضعیت نمونه معتبر نیست.";
  else if (
    draft.status === "available" &&
    draft.modelRefs.some(
      (id) =>
        !mockModels.some(
          (model) => model.id === id && model.status === "available",
        ),
    )
  )
    errors.status =
      "در این فرم Prototype، حالت در دسترس فقط با اعضای در دسترس نمونه مجاز است؛ وضعیت را نامشخص کنید یا اعضا را تغییر دهید.";
  return errors;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function text(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit;
}
function comboRecord(value: unknown): value is ComboRecord {
  return (
    isRecord(value) &&
    text(value.id, 200) &&
    (value.id.startsWith("local/combo/") ||
      mockCombos.some((combo) => combo.id === value.id)) &&
    text(value.name, 80) &&
    value.name.trim().length > 0 &&
    value.local === true &&
    text(value.status, 20) &&
    ["available", "unavailable", "unknown"].includes(value.status) &&
    (value.description === undefined || text(value.description, 1000)) &&
    (value.strategy === undefined || text(value.strategy, 100)) &&
    (value.modelRefs === undefined ||
      (Array.isArray(value.modelRefs) &&
        value.modelRefs.length <= 6 &&
        value.modelRefs.every(
          (id: unknown) => text(id, 200) && id.length > 0,
        ) &&
        new Set(value.modelRefs).size === value.modelRefs.length)) &&
    (value.capabilities === undefined ||
      (Array.isArray(value.capabilities) &&
        value.capabilities.length <= 20 &&
        value.capabilities.every((cap: unknown) => text(cap, 100)))) &&
    (value.metadata === undefined ||
      (isRecord(value.metadata) &&
        Object.keys(value.metadata).length <= 20 &&
        Object.values(value.metadata).every((entry) => text(entry, 2000)))) &&
    (value.updatedAt === undefined ||
      (text(value.updatedAt, 64) &&
        Number.isFinite(Date.parse(value.updatedAt))))
  );
}

export function readLocalCombos(): ComboRecord[] {
  const raw = localStorage.getItem(localCombosKey);
  if (raw === null) return [];
  if (raw.length > 1000000) throw new Error("Invalid combo prototypes");
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.overrides) ||
    value.overrides.length > 100 ||
    !value.overrides.every(comboRecord) ||
    new Set(value.overrides.map((combo: ComboRecord) => combo.id)).size !==
      value.overrides.length
  )
    throw new Error("Invalid combo prototypes");
  return value.overrides;
}

export function saveLocalCombos(overrides: ComboRecord[]): void {
  localStorage.setItem(
    localCombosKey,
    JSON.stringify({ version: 1, overrides }),
  );
}
