-- Jednolite strony jachtów: krótka nazwa, zdjęcie, lead, parametry i sekcje opisu.
ALTER TABLE "YachtType" ADD COLUMN "shortName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "YachtType" ADD COLUMN "lead" TEXT NOT NULL DEFAULT '';
ALTER TABLE "YachtType" ADD COLUMN "photo" TEXT NOT NULL DEFAULT '';
ALTER TABLE "YachtType" ADD COLUMN "specs" JSONB;
ALTER TABLE "YachtType" ADD COLUMN "sections" JSONB;
