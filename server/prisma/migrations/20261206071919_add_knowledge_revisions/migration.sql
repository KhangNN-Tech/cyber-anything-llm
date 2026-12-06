-- CreateTable
CREATE TABLE "knowledge_revisions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "material_id" INTEGER NOT NULL,
    "previous_title" TEXT NOT NULL,
    "previous_content" TEXT NOT NULL,
    "previous_status" TEXT,
    "change_type" TEXT NOT NULL DEFAULT 'correction',
    "reason" TEXT,
    "changed_by_user_id" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "knowledge_revisions_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "knowledge_materials" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "knowledge_revisions_material_id_created_at_idx" ON "knowledge_revisions"("material_id", "created_at");
