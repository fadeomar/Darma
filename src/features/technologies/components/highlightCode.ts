import type { TechnologyExample } from "../schema";

export type CodeToken = { text: string; type: "plain" | "comment" | "string" | "keyword" | "number" };
type Language = TechnologyExample["language"];

const words = (value: string) => new Set(value.split(" "));
const JS = words("as async await break case catch class const continue default else export extends finally for from function if import in instanceof interface let new null of return switch throw true false try type typeof undefined while");
const KEYWORDS: Record<Language, Set<string>> = {
  typescript: JS,
  javascript: JS,
  tsx: JS,
  python: words("and as async await class def elif else except False finally for from if import in is lambda None not or pass raise return True try while with yield"),
  sql: words("select from where join left on as and or not null insert into values update set delete create table index primary key references unique check default begin commit rollback returning order by group having limit integer bigint text timestamptz generated always identity explain analyze"),
  bash: words("cd if then else fi for do done export npm npx docker git kubectl node"),
  yaml: words("true false null"),
  dockerfile: words("FROM AS WORKDIR COPY RUN ENV EXPOSE USER CMD ENTRYPOINT ARG HEALTHCHECK"),
  json: words("true false null"),
  graphql: words("query mutation subscription type input enum interface schema fragment on extend"),
  http: words("GET POST PUT PATCH DELETE HTTP"),
  html: words(""),
};
const HASH_COMMENTS = new Set<Language>(["python", "bash", "yaml", "dockerfile", "graphql"]);
const SLASH_COMMENTS = new Set<Language>(["typescript", "javascript", "tsx"]);

/**
 * Small, server-only colouring for the short examples in the technology pages.
 * It never changes the text: joining the tokens always gives the original code,
 * which the tests check. A full highlighter would add a dependency for little gain.
 */
export function highlightCode(code: string, language: Language): CodeToken[] {
  const comment = SLASH_COMMENTS.has(language) ? "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/" : HASH_COMMENTS.has(language) ? "(?<=^|\\s)#[^\\n]*" : language === "sql" ? "--[^\\n]*" : language === "html" ? "<!--[\\s\\S]*?-->" : "(?!)";
  const string = "\"\"\"[\\s\\S]*?\"\"\"|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'|`(?:\\\\.|[^`\\\\])*`";
  const pattern = new RegExp(`(${comment})|(${string})|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_][\\w]*)`, "gm");
  const keywords = KEYWORDS[language];
  const tokens: CodeToken[] = [];
  const push = (text: string, type: CodeToken["type"]) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last?.type === type) last.text += text;
    else tokens.push({ text, type });
  };
  let position = 0;
  for (const match of code.matchAll(pattern)) {
    push(code.slice(position, match.index), "plain");
    const [text, isComment, isString, isNumber] = match;
    const isKeyword = keywords.has(language === "sql" ? text.toLowerCase() : text);
    push(text, isComment ? "comment" : isString ? "string" : isNumber ? "number" : isKeyword ? "keyword" : "plain");
    position = match.index + text.length;
  }
  push(code.slice(position), "plain");
  return tokens;
}
