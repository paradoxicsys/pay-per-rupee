/**
 * Registry of bundled company files. Add one import + one entry per company.
 * A test checks that every *.json in this folder is listed here (and vice versa),
 * and that each file is named after its ticker.
 */
import ETERNAL from "./ETERNAL.json";
import MRF from "./MRF.json";
import PRISMOYO from "./PRISMOYO.json";

export interface RawCompanyFile {
  file: string;
  /** Unvalidated JSON: always pass through parseCompanyRecord before use. */
  data: unknown;
}

export const COMPANY_FILES: RawCompanyFile[] = [
  { file: "PRISMOYO.json", data: PRISMOYO },
  { file: "ETERNAL.json", data: ETERNAL },
  { file: "MRF.json", data: MRF },
];
