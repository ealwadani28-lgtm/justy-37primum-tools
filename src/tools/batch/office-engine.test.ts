import { describe, expect, test } from "vitest";
import { officeKind, pageBreaks } from "./office-engine";
describe("Word/Excel to PDF", () => {
  test("pages never cut through a line when a block boundary fits", () => {
    const blocks: Array<[number, number]> = [[0, 400], [400, 900], [900, 1300]];
    expect(pageBreaks(blocks, 1300, 1000)).toEqual([[0, 900], [900, 1300]]);
  });
  test("every pixel of the document lands on some page", () => {
    const pages = pageBreaks([], 2500, 1000);
    expect(pages).toEqual([[0, 1000], [1000, 2000], [2000, 2500]]);
  });
  test("only real Word and spreadsheet files are accepted", () => {
    expect(officeKind("report.docx")).toBe("word");
    expect(officeKind("sales.XLSX")).toBe("sheet");
    expect(officeKind("old.doc")).toBeNull();
  });
});
