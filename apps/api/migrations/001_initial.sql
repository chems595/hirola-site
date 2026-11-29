-- PROJET FOOTBALL — schéma initial.
-- Choix : les entités du domaine (documents riches, versionnés par le contrat TypeScript) sont
-- stockées en JSONB ; les champs utilisés pour filtrer/trier sont extraits en colonnes indexées.

CREATE TABLE IF NOT EXISTS competitions (
  id          TEXT PRIMARY KEY,
  data        JSONB NOT NULL,
  coverage    JSONB,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
  id               TEXT PRIMARY KEY,
  competition_id   TEXT NOT NULL,
  kickoff          TIMESTAMPTZ NOT NULL,
  status           TEXT NOT NULL,
  source           TEXT NOT NULL,
  data             JSONB NOT NULL,
  events           JSONB NOT NULL DEFAULT '[]'::jsonb,
  statistics       JSONB,
  lineups          JSONB,
  last_synced_at   TIMESTAMPTZ NOT NULL,
  detail_synced_at TIMESTAMPTZ,
  finalized_at     TIMESTAMPTZ,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS matches_kickoff_idx ON matches (kickoff);
CREATE INDEX IF NOT EXISTS matches_unfinalized_idx ON matches (kickoff) WHERE finalized_at IS NULL;
CREATE INDEX IF NOT EXISTS matches_competition_idx ON matches (competition_id, kickoff);

-- Correspondance des identifiants externes (multi-fournisseurs).
CREATE TABLE IF NOT EXISTS external_ids (
  entity_type  TEXT NOT NULL,          -- match | team | player | competition
  provider     TEXT NOT NULL,
  external_id  TEXT NOT NULL,
  internal_id  TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, provider, external_id)
);
CREATE INDEX IF NOT EXISTS external_ids_internal_idx ON external_ids (entity_type, internal_id);

-- Outbox transactionnelle des changements (temps réel + notifications).
CREATE TABLE IF NOT EXISTS match_changes (
  id            BIGSERIAL PRIMARY KEY,
  dedupe_key    TEXT NOT NULL UNIQUE,
  match_id      TEXT NOT NULL,
  kind          TEXT NOT NULL,
  payload       JSONB NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS match_changes_pending_idx ON match_changes (id) WHERE claimed_at IS NULL;

-- Traçabilité des conflits entre fournisseurs.
CREATE TABLE IF NOT EXISTS data_conflicts (
  id            BIGSERIAL PRIMARY KEY,
  entity_type   TEXT NOT NULL,
  entity_id     TEXT NOT NULL,
  field         TEXT NOT NULL,
  chosen        JSONB NOT NULL,
  alternatives  JSONB NOT NULL,
  reason        TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_by   TEXT
);

-- Installations (aucun compte : identifiant aléatoire + secret haché).
CREATE TABLE IF NOT EXISTS installations (
  id            UUID PRIMARY KEY,
  secret_hash   TEXT NOT NULL,
  platform      TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  locale        TEXT NOT NULL,
  time_zone     TEXT NOT NULL,
  push_token    TEXT,
  categories    TEXT[] NOT NULL DEFAULT ARRAY['kickoff','goal','goal_cancelled','red_card','full_time','lineups'],
  quiet_start   TEXT,
  quiet_end     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS installations_push_token_idx ON installations (push_token);
CREATE INDEX IF NOT EXISTS installations_last_seen_idx ON installations (last_seen_at);

CREATE TABLE IF NOT EXISTS follows (
  installation_id UUID NOT NULL REFERENCES installations (id) ON DELETE CASCADE,
  kind            TEXT NOT NULL CHECK (kind IN ('team', 'competition', 'match', 'player')),
  target_id       TEXT NOT NULL,
  PRIMARY KEY (installation_id, kind, target_id)
);
CREATE INDEX IF NOT EXISTS follows_target_idx ON follows (kind, target_id);

CREATE TABLE IF NOT EXISTS notification_deliveries (
  installation_id UUID NOT NULL REFERENCES installations (id) ON DELETE CASCADE,
  dedupe_key      TEXT NOT NULL,
  status          TEXT NOT NULL,
  ticket_id       TEXT,
  error           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (installation_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS notification_deliveries_created_idx ON notification_deliveries (created_at);
