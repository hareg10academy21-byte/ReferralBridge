-- RB-004: Replace authUserId with email + non-null passwordHash on User.
-- Preserves all existing User foreign keys and relationships without deleting data
-- or fabricating password hashes.
--
-- If existing User rows exist in the target database prior to applying this migration,
-- this guard aborts cleanly inside the transaction so the operator can either:
--   1. Run the documented two-step backfill procedure (add nullable columns, backfill
--      real email + bcrypt password hashes via DEMO_USER_PASSWORD, then enforce NOT NULL), or
--   2. Clear unmigrated RB-003 demo rows via `npm run demo:reset -- --confirm-demo-reset`
--      in non-production environments before running `prisma migrate deploy` and `prisma:seed`.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "User") THEN
    RAISE EXCEPTION 'RB-004 migration aborted: existing rows detected in "User". Refusing to fabricate password hashes or delete data. Follow the RB-004 backfill or non-production demo reset procedure in README.md before retrying.';
  END IF;
END $$;

-- DropIndex
DROP INDEX "User_authUserId_key";

-- AlterTable
ALTER TABLE "User"
DROP COLUMN "authUserId",
ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "passwordHash" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
