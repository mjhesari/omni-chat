"use client";
import { useI18n } from "@/lib/i18n";

import { Children, isValidElement, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { CopyButton } from "@/components/ui/copy-button";

function textContent(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) =>
      typeof child === "string" || typeof child === "number"
        ? String(child)
        : isValidElement<{ children?: ReactNode }>(child)
          ? textContent(child.props.children)
          : "",
    )
    .join("");
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const { t } = useI18n();

  const child = Children.toArray(children)[0];
  const className = isValidElement<{ className?: string }>(child)
    ? (child.props.className ?? "")
    : "";
  const language = /language-([\w-]+)/.exec(className)?.[1] ?? "text";
  return (
    <div className="code-block" dir="ltr">
      <div className="code-header">
        <span>{language}</span>
        <CopyButton
          text={textContent(children).replace(/\n$/, "")}
          label={t("کپی کد")}
        />
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label={t("کد {0}؛ قابل پیمایش با کیبورد", { "0": language })}
      >
        {children}
      </pre>
    </div>
  );
}

export function MessageContent({ content }: { content: string }) {
  const { t } = useI18n();

  return (
    <div className="message-markdown" dir="auto">
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        skipHtml
        components={{
          pre: CodeBlock,
          table: ({ children }) => (
            <table
              tabIndex={0}
              aria-label={t("جدول پاسخ؛ قابل پیمایش با کیبورد")}
            >
              {children}
            </table>
          ),
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
