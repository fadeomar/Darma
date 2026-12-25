-- CreateEnum
CREATE TYPE "ExploreProjectStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateTable
CREATE TABLE "ExploreProject" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ExploreProjectStatus" NOT NULL DEFAULT 'draft',
    "metadata" JSONB NOT NULL,
    "source" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "hasUnpublishedChanges" BOOLEAN NOT NULL DEFAULT true,
    "publishedRevisionId" TEXT,
    "firstPublishedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExploreProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExploreProjectRevision" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "source" JSONB NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExploreProjectRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExploreAssetBlob" (
    "sha256" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExploreAssetBlob_pkey" PRIMARY KEY ("sha256")
);

-- CreateTable
CREATE TABLE "ExploreProjectAsset" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExploreProjectAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExploreProject_slug_key" ON "ExploreProject"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "ExploreProject_publishedRevisionId_key" ON "ExploreProject"("publishedRevisionId");

-- CreateIndex
CREATE INDEX "ExploreProject_status_idx" ON "ExploreProject"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ExploreProjectRevision_projectId_number_key" ON "ExploreProjectRevision"("projectId", "number");

-- CreateIndex
CREATE INDEX "ExploreProjectAsset_sha256_idx" ON "ExploreProjectAsset"("sha256");

-- CreateIndex
CREATE UNIQUE INDEX "ExploreProjectAsset_projectId_scope_path_key" ON "ExploreProjectAsset"("projectId", "scope", "path");

-- AddForeignKey
ALTER TABLE "ExploreProjectRevision" ADD CONSTRAINT "ExploreProjectRevision_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ExploreProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExploreProjectAsset" ADD CONSTRAINT "ExploreProjectAsset_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ExploreProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExploreProjectAsset" ADD CONSTRAINT "ExploreProjectAsset_sha256_fkey" FOREIGN KEY ("sha256") REFERENCES "ExploreAssetBlob"("sha256") ON DELETE RESTRICT ON UPDATE CASCADE;

