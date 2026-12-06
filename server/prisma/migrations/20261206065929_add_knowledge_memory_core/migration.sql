-- AlterTable
ALTER TABLE "workspaces" ADD COLUMN "knowledge_allow_member_review" BOOLEAN DEFAULT false;
ALTER TABLE "workspaces" ADD COLUMN "knowledge_analysis_model" TEXT;
ALTER TABLE "workspaces" ADD COLUMN "knowledge_analysis_provider" TEXT;
ALTER TABLE "workspaces" ADD COLUMN "knowledge_memory_enabled" BOOLEAN DEFAULT true;

-- CreateTable
CREATE TABLE "knowledge_raw_inputs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "workspace_id" INTEGER NOT NULL,
    "user_id" INTEGER,
    "source_chat_id" INTEGER,
    "content" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "trigger_type" TEXT NOT NULL DEFAULT 'slash_learn',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "knowledge_raw_inputs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "knowledge_materials" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "public_id" TEXT NOT NULL,
    "workspace_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "normalized_content" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'fact',
    "status" TEXT DEFAULT 'PROPOSED',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "salience" REAL NOT NULL DEFAULT 1.0,
    "reinforcement_count" INTEGER NOT NULL DEFAULT 1,
    "last_used_at" DATETIME,
    "archived_at" DATETIME,
    "created_by_user_id" INTEGER,
    "confirmed_by_user_id" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "knowledge_materials_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "knowledge_material_sources" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "material_id" INTEGER NOT NULL,
    "raw_input_id" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "knowledge_material_sources_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "knowledge_materials" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "knowledge_material_sources_raw_input_id_fkey" FOREIGN KEY ("raw_input_id") REFERENCES "knowledge_raw_inputs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "knowledge_ingestion_runs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "workspace_id" INTEGER NOT NULL,
    "raw_input_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "provider" TEXT,
    "model" TEXT,
    "result_summary_json" TEXT,
    "error_message" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" DATETIME,
    CONSTRAINT "knowledge_ingestion_runs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "knowledge_ingestion_runs_raw_input_id_fkey" FOREIGN KEY ("raw_input_id") REFERENCES "knowledge_raw_inputs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "knowledge_raw_inputs_workspace_id_created_at_idx" ON "knowledge_raw_inputs"("workspace_id", "created_at");

-- CreateIndex
CREATE INDEX "knowledge_raw_inputs_workspace_id_content_hash_idx" ON "knowledge_raw_inputs"("workspace_id", "content_hash");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_materials_public_id_key" ON "knowledge_materials"("public_id");

-- CreateIndex
CREATE INDEX "knowledge_materials_workspace_id_status_archived_at_idx" ON "knowledge_materials"("workspace_id", "status", "archived_at");

-- CreateIndex
CREATE INDEX "knowledge_materials_workspace_id_created_at_idx" ON "knowledge_materials"("workspace_id", "created_at");

-- CreateIndex
CREATE INDEX "knowledge_material_sources_raw_input_id_idx" ON "knowledge_material_sources"("raw_input_id");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_material_sources_material_id_raw_input_id_key" ON "knowledge_material_sources"("material_id", "raw_input_id");

-- CreateIndex
CREATE INDEX "knowledge_ingestion_runs_workspace_id_created_at_idx" ON "knowledge_ingestion_runs"("workspace_id", "created_at");

-- CreateIndex
CREATE INDEX "knowledge_ingestion_runs_raw_input_id_idx" ON "knowledge_ingestion_runs"("raw_input_id");
