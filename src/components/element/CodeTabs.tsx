
"use client";

import React, { useState } from "react";
import CodeEditor, { CodeText } from "@/components/CodeEditor";

type Tab = "html" | "css" | "js";

type Props = {
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  setHtmlCode: React.Dispatch<React.SetStateAction<string>>;
  setCssCode: React.Dispatch<React.SetStateAction<string>>;
  setJsCode: React.Dispatch<React.SetStateAction<string>>;
  initialTab?: Tab;
  className?: string;
};

const tabs: Tab[] = ["html", "css", "js"];

export default function CodeTabs({
  htmlCode,
  cssCode,
  jsCode,
  setHtmlCode,
  setCssCode,
  setJsCode,
  initialTab = "html",
  className = "",
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);
  const panels = [
    { tab: "html", language: "html", code: htmlCode, setCode: setHtmlCode },
    { tab: "css", language: "css", code: cssCode, setCode: setCssCode },
    { tab: "js", language: "javascript", code: jsCode, setCode: setJsCode },
  ] as const;

  return (
    <section className={["overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-code-border)] bg-[var(--color-code-bg)] shadow-[var(--shadow-card)]", className].join(" ")}>
      <div className="flex items-center justify-between border-b border-[var(--color-code-border)] bg-[var(--color-code-surface)] px-3 py-2">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-code-muted)]">Source editor</p>
        <div className="inline-flex rounded-[var(--radius-full)] border border-[var(--color-code-border)] bg-[var(--color-code-bg)] p-1">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`rounded-[var(--radius-full)] px-3 py-1 font-mono text-xs font-bold uppercase tracking-[0.08em] transition ${
                activeTab === tab
                  ? "bg-[var(--color-primary)] text-[var(--color-primary-text)]"
                  : "text-[var(--color-code-muted)] hover:text-[var(--color-code-text)]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[var(--color-code-bg)] p-2">
        {panels.map(({ tab, language, code, setCode }) => (
          <div key={tab} hidden={activeTab !== tab}>
            {activeTab === tab ? (
              <CodeEditor
                code={code}
                setCode={setCode}
                language={language}
                showCodeWhileLoading
                analyticsContext={`${tab} code form element`}
              />
            ) : (
              // Every language is in the page from the start, not only the open tab.
              <CodeText code={code} language={language} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
