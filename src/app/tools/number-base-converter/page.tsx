import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata } from "@/features/tools/seo";
import { ToolGuide } from "../_shared/ToolGuide";
import { ToolBreadcrumbJsonLd } from "../_shared/ToolBreadcrumbJsonLd";
import NumberBaseConverter from "./NumberBaseConverter";

const toolId = "number-base-converter";

export function generateMetadata() {
  const tool = getToolRegistry().getById(toolId);
  return tool ? buildToolMetadata(tool) : {};
}

export default function NumberBaseConverterPage() {
  const tool = getToolRegistry().getById(toolId);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} headerSize="minimal" maxWidth="wide" article={
      <ToolGuide
        uses={[
          "Turn a hexadecimal value from a program into decimal.",
          "Check binary homework.",
          "Read very large numbers without rounding.",
        ]}
        steps={[
          "Enter a whole number.",
          "Choose the base it is written in.",
          "Read the results and copy the one you need.",
        ]}
        limits="Works with whole numbers up to 256 digits, including negative numbers. Negative results use a minus sign, not two's complement. Decimal fractions are not supported. This tool converts numbers. To encode text or files, use the Base64 tool."
      />
    }>
      <ToolBreadcrumbJsonLd tool={tool} />
      <NumberBaseConverter />
    </ToolPage>
  );
}
