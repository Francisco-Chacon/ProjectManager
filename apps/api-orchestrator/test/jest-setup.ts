delete process.env["SUPABASE_URL"];
delete process.env["SUPABASE_ANON_KEY"];
delete process.env["SUPABASE_SERVICE_ROLE_KEY"];

process.env["DATABASE_URL"] = process.env["DATABASE_URL"] || "postgresql://postgres:postgres@localhost:5432/inverai_test";
process.env["JWT_SECRET"] = process.env["JWT_SECRET"] || "inverai-test-secret";
process.env["ENCRYPTION_KEY"] = process.env["ENCRYPTION_KEY"] || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
