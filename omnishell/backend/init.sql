CREATE TABLE IF NOT EXISTS todos (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE
);

-- Enable Electric on the table (this might require the electric extension if using PGLITE, but for standard Electric service, we usually don't need an extension in Postgres itself unless we are using the older sync strategy.
-- For the new Electric (v1/Shapes), we just need WAL level logical.
-- However, creating a publication is good practice.
CREATE PUBLICATION electric_publication FOR ALL TABLES;
