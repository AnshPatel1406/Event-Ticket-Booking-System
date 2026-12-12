-- Defines the accounts read by the authentication routes.
-- Applied by db:migrate and by the isolated database test setup.
CREATE TABLE users (
  -- A generated ID stays stable across logins and identifies the buyer on receipts.
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Enforce one account per normalized email even for simultaneous registrations.
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  -- Public registrations default to user; constrain permissions to the two supported roles.
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))
);
