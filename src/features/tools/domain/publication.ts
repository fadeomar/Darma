import type { ToolDefinition } from "./tool";

export function isPublicReadyTool(tool: ToolDefinition): boolean {
  return tool.visibility === "public" && tool.status === "ready" && tool.completion === 100;
}
