/** Marks a field the user changed from its sourced value. */
export function EditedTag() {
  return (
    <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
      <span className="sr-only">, </span>Edited by you
    </span>
  );
}
