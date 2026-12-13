CREATE TABLE IF NOT EXISTS "diary_annotations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "diaryId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "diary_annotations_diaryId_fkey" FOREIGN KEY ("diaryId")
        REFERENCES "diaries" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "diary_annotations_diaryId_createdAt_idx"
    ON "diary_annotations"("diaryId", "createdAt");
