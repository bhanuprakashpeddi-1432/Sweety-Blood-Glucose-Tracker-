CREATE TABLE users (
  id serial PRIMARY KEY,
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL
);
CREATE TABLE readings (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day date NOT NULL,
  slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 3),
  value integer NOT NULL CHECK (value BETWEEN 40 AND 600),
  UNIQUE (user_id, day, slot)
);
