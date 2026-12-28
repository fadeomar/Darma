import type { Metadata } from "next";
import { notFound } from "next/navigation";
import categoriesData from "@/data/category.json";
import type { SearchParams } from "@/types";
import {
  getPublicSecondaryCategories,
  searchElementsDTO,
} from "@/server/services/search.service";
import { buildPageSharing } from "@/features/tools/seo";
import CategoryClient from "./CategoryClient";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}

function normalizeFilter(param: string | string[] | undefined): string[] {
  if (!param) return [];
  if (Array.isArray(param)) {
    return param.flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
  }
  return param.split(",").map((value) => value.trim()).filter(Boolean);
}

/** Only listed categories have a page. Any other address is a 404, not an empty page. */
function getCategory(slug: string) {
  return categoriesData.categories.find((category) => category.name === slug) ?? notFound();
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { name, description } = getCategory((await params).slug);
  const title = `${name.replace(/-/g, " ")} | Darma Categories`;
  const path = `/categories/${name}`;
  const hasFilters = Object.values(await searchParams).some((value) => (Array.isArray(value) ? value.some(Boolean) : Boolean(value)));

  return {
    title,
    description,
    alternates: { canonical: path },
    robots: { index: !hasFilters, follow: true },
    ...buildPageSharing({ title, description, path }),
  };
}

async function fetchCategoryData(slug: string, searchParams: SearchParams) {
  const { q = "", page = "1" } = searchParams;
  const selectedSecondaryCategories = normalizeFilter(searchParams.secCat);
  const currentPage = Math.max(1, Number(page || 1));
  const trimmedQuery = q.trim();
  const [searchResult, allSecondaryCategories] = await Promise.all([
    searchElementsDTO({
      q: trimmedQuery,
      mainCategory: [slug],
      secondaryCategory: selectedSecondaryCategories,
      page: currentPage,
      pageSize: 6,
      sort: "newest",
      visibility: "public",
      includeShortDescription: true,
    }),
    getPublicSecondaryCategories(slug),
  ]);

  return {
    elementsDTO: searchResult.items,
    total: searchResult.total,
    allSecondaryCategories,
    selectedSecondaryCategories,
    currentPage: searchResult.page,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { description } = getCategory(slug);
  const resolvedParams = await searchParams;
  const { elementsDTO, total, allSecondaryCategories, selectedSecondaryCategories, currentPage } =
    await fetchCategoryData(slug, resolvedParams);

  return (
    <CategoryClient
      serverElements={elementsDTO}
      serverTotal={total}
      mainCategory={slug}
      allSecondaryCategories={allSecondaryCategories}
      selectedSecondaryCategories={selectedSecondaryCategories}
      currentPage={currentPage}
      description={description}
      searchQuery={resolvedParams.q || ""}
    />
  );
}
