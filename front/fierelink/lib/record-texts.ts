import type { RecordTexts } from "@/components/dashboard/record-manager";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Texts of a record manager: the shared buttons plus what is specific to the records. */
export function recordTexts(
  dict: Dictionary,
  specific: Pick<RecordTexts, "empty" | "add" | "editTitle" | "saved" | "deleted">,
): RecordTexts {
  return {
    ...specific,
    editButton: dict.records.edit,
    delete: dict.records.delete,
    deleteQuestion: dict.records.deleteQuestion,
    confirmDelete: dict.records.confirmDelete,
    cancel: dict.records.cancel,
    save: dict.common.save,
    sending: dict.common.sending,
    errorTitle: dict.common.errorSummary,
  };
}
