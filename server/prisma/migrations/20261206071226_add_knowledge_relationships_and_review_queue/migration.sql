-- CreateTable
CREATE TABLE "knowledge_relationships" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "workspace_id" INTEGER NOT NULL,
    "from_material_id" INTEGER NOT NULL,
    "to_material_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'RELATED_TO',
    "origin" TEXT NOT NULL DEFAULT 'ai_inferred',
    "note" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "knowledge_relationships_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "knowledge_relationships_from_material_id_fkey" FOREIGN KEY ("from_material_id") REFERENCES "knowledge_materials" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "knowledge_relationships_to_material_id_fkey" FOREIGN KEY ("to_material_id") REFERENCES "knowledge_materials" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "knowledge_pending_actions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "workspace_id" INTEGER NOT NULL,
    "ingestion_run_id" INTEGER,
    "raw_input_id" INTEGER,
    "action_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "target_material_id" INTEGER,
    "payload_json" TEXT NOT NULL,
    "reasoning" TEXT,
    "resolved_by_user_id" INTEGER,
    "resolution_note" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" DATETIME,
    CONSTRAINT "knowledge_pending_actions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "knowledge_pending_actions_target_material_id_fkey" FOREIGN KEY ("target_material_id") REFERENCES "knowledge_materials" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "knowledge_relationships_workspace_id_type_idx" ON "knowledge_relationships"("workspace_id", "type");

-- CreateIndex
CREATE INDEX "knowledge_relationships_to_material_id_idx" ON "knowledge_relationships"("to_material_id");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_relationships_from_material_id_to_material_id_type_key" ON "knowledge_relationships"("from_material_id", "to_material_id", "type");

-- CreateIndex
CREATE INDEX "knowledge_pending_actions_workspace_id_status_created_at_idx" ON "knowledge_pending_actions"("workspace_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "knowledge_pending_actions_target_material_id_idx" ON "knowledge_pending_actions"("target_material_id");
