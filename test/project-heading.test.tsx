import { describe,expect,it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { ProjectTitle, titleValue } from "@/components/ProjectTitle";

describe("Project names on narrow phones", () => {
  it.each(["ja","en"] as const)("keeps a long %s title in a single masked, wrapping field", locale => {
    const name="Build: Apple iPad mini 4 (2015) · Kitchen calendar";
    const markup = renderToStaticMarkup(createElement(ProjectTitle,{locale,value:name,onChange:()=>{ throw Error("edited"); }}));
    expect(markup).toMatch(/^<textarea/);
    expect(markup).toContain('aria-label="'+(locale==="ja" ? "工作名" : "Project title")+'"');
    expect(markup).toMatch(/maxlength="120"/i);
    expect(markup).toContain('ph-no-capture');
    expect(markup.split(name).length).toBe(2);
  });
  it("keeps a single-line title when pasting multiple lines",()=>{
    expect(titleValue("Pi\r\nの\n時計")).toBe("Pi の 時計");
    expect(titleValue("あ".repeat(121))).toHaveLength(120);
  });
});
