import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Window } from "happy-dom";
import { clipMarkdown } from "./clip-markdown";
import { isAllowedMarkdownImageSrc, RepoMarkdown, resolveRepoContentUrl } from "./markdown";

describe("GitHub Markdown alerts", () => {
  function render(source: string) {
    const doc = new Window().document;
    doc.body.innerHTML = renderToStaticMarkup(createElement(RepoMarkdown, {
      owner: "powerlive-io", repo: "bili-shadowreplay", children: source,
    }));
    return doc.body;
  }

  for (const type of ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"]) {
    test(`renders the ${type} alert with its contents and following list`, () => {
      const body = render(`> [!${type}]\n> 参考 [安装准备](https://bsr.powerlive.io/)。\n> macOS 版本说明\n\n- 更新内容`);
      const alert = body.querySelector(`.markdown-alert-${type.toLowerCase()}`);
      expect(alert?.querySelector(".markdown-alert-title")?.textContent).toBe(type);
      expect(alert?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
      expect(alert?.querySelector("a")?.href).toBe("https://bsr.powerlive.io/");
      expect(alert?.textContent).toContain("。\nmacOS 版本说明");
      expect(body.textContent).not.toContain(`[!${type}]`);
      expect(alert?.nextElementSibling?.tagName).toBe("UL");
    });
  }

  test("keeps ordinary quotes, code and unknown markers literal", () => {
    const body = render("> 普通引用\n\n> [!OTHER]\n> 内容\n\n`[!NOTE]`");
    expect(body.querySelectorAll("blockquote")).toHaveLength(2);
    expect(body.textContent).toContain("[!OTHER]");
    expect(body.querySelector("code")?.textContent).toBe("[!NOTE]");
    expect(body.querySelector(".markdown-alert")).toBeNull();
  });
});

describe("isAllowedMarkdownImageSrc", () => {
  test("allows GitHub-controlled https hosts", () => {
    expect(isAllowedMarkdownImageSrc("https://raw.githubusercontent.com/o/r/HEAD/img.png")).toBe(
      true,
    );
    expect(
      isAllowedMarkdownImageSrc("https://user-images.githubusercontent.com/1/abc.png"),
    ).toBe(true);
    expect(isAllowedMarkdownImageSrc("https://camo.githubusercontent.com/abc")).toBe(true);
    expect(isAllowedMarkdownImageSrc("https://avatars.githubusercontent.com/u/1")).toBe(true);
    expect(isAllowedMarkdownImageSrc("https://github.com/user-attachments/assets/abc")).toBe(
      true,
    );
    expect(isAllowedMarkdownImageSrc("https://www.github.com/o/r/raw/main/x.png")).toBe(true);
  });

  test("rejects attacker and non-https hosts", () => {
    expect(isAllowedMarkdownImageSrc("https://evil.tld/px.gif")).toBe(false);
    expect(isAllowedMarkdownImageSrc("http://raw.githubusercontent.com/o/r/HEAD/x.png")).toBe(
      false,
    );
    expect(isAllowedMarkdownImageSrc("//evil.tld/px.gif")).toBe(false);
    expect(isAllowedMarkdownImageSrc("https://evilgithubusercontent.com/x.png")).toBe(false);
    expect(isAllowedMarkdownImageSrc("https://notgithub.com/x.png")).toBe(false);
    expect(isAllowedMarkdownImageSrc("data:image/png;base64,abc")).toBe(false);
    expect(isAllowedMarkdownImageSrc("/relative/path.png")).toBe(false);
  });
});

describe("resolveRepoContentUrl", () => {
  test("rewrites relative paths onto raw.githubusercontent.com", () => {
    expect(resolveRepoContentUrl("docs/logo.png", "acme", "app", "v1")).toBe(
      "https://raw.githubusercontent.com/acme/app/v1/docs/logo.png",
    );
  });
});

describe("clipMarkdown", () => {
  test("leaves short sources unchanged", () => {
    expect(clipMarkdown("hello", 100)).toBe("hello");
  });

  test("truncates oversized sources with an ellipsis marker", () => {
    const source = "a".repeat(50);
    expect(clipMarkdown(source, 20)).toBe(`${"a".repeat(20)}\n\n…\n`);
  });
});
