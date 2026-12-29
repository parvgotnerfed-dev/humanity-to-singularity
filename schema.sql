-- PostgreSQL 15+ with PostGIS. Proposed editorial backend, not required on Pages.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TYPE entity_kind AS ENUM ('person','polity','culture','war','battle','skirmish','treaty','invention','turning_point','route','participant');
CREATE TYPE edge_kind AS ENUM ('mentor','knowledge','emulation','conflict','diplomacy','consequence','historical_context','group','participant','local_context');
CREATE TYPE confidence AS ENUM ('documented','inferred','contested','traditional','unknown');
-- Contiguous ordinal years. 1 BCE = 0, 1 CE = 1. All ranges use [start, end).
CREATE TABLE entity (
 id text PRIMARY KEY, kind entity_kind NOT NULL, name text NOT NULL,
 active int4range NOT NULL CHECK (NOT isempty(active)), event_year integer NOT NULL,
 date_basis text NOT NULL, certainty confidence NOT NULL, summary text,
 rank smallint NOT NULL DEFAULT 1, min_zoom real NOT NULL DEFAULT 0,
 is_guided boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 1,
 CHECK (active @> event_year)
);
CREATE INDEX by_period ON entity USING gist (active);
CREATE INDEX per_kind ON entity(kind,event_year);
CREATE INDEX guided_by_year ON entity(event_year,rank DESC) WHERE is_guided;
CREATE INDEX entity_search ON entity USING gin(to_tsvector('simple',name));
CREATE TABLE alias (entity_id text REFERENCES entity, name text, language text, PRIMARY KEY(entity_id,name,language));
CREATE TABLE region (id text PRIMARY KEY, name text NOT NULL, footprint geometry(MultiPolygon,4326));
CREATE INDEX region_bounds ON region USING gist(footprint);
CREATE TABLE location (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, entity_id text NOT NULL REFERENCES entity,
 region_id text REFERENCES region, label text, role text NOT NULL,
 period int4range NOT NULL, shape geometry(Geometry,4326) NOT NULL,
 accuracy_km numeric CHECK(accuracy_km>=0), certainty confidence NOT NULL
);
CREATE INDEX spatial_time ON location USING gist(shape,period);
CREATE INDEX by_region ON location(region_id,entity_id);
CREATE INDEX entity_locations ON location(entity_id);
CREATE TABLE edge (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 src text NOT NULL REFERENCES entity, dst text NOT NULL REFERENCES entity,
 kind edge_kind NOT NULL, rationale text NOT NULL, certainty confidence NOT NULL,
 valid_during int4range, CHECK(src<>dst), UNIQUE(src,dst,kind)
);
CREATE INDEX reverse_links ON edge(dst,kind,src);
CREATE TABLE source (
 id text PRIMARY KEY, title text NOT NULL, url text NOT NULL, rights text NOT NULL, edition text, accessed date
);
CREATE TABLE citation (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, source_id text NOT NULL REFERENCES source,
 entity_id text REFERENCES entity, edge_id bigint REFERENCES edge, location_id bigint REFERENCES location,
 locator text, note text, CHECK (num_nonnulls(entity_id,edge_id,location_id)=1)
);
CREATE INDEX entity_evidence ON citation(entity_id);
CREATE INDEX edge_evidence ON citation(edge_id);
CREATE TABLE external_id (
 source_id text REFERENCES source, original_id text, entity_id text NOT NULL REFERENCES entity,
 PRIMARY KEY(source_id,original_id)
);
-- Each gate is an OR group. All rows inside one gate must hold.
CREATE TABLE unlock_rule (
 target text REFERENCES entity, gate integer, requires text REFERENCES entity,
 CHECK(target<>requires), PRIMARY KEY(target,gate,requires)
);
CREATE INDEX next_discoveries ON unlock_rule(requires);
CREATE TABLE campaign (
 id uuid PRIMARY KEY, release text NOT NULL, current_tick integer NOT NULL,
 frontier integer NOT NULL, settings jsonb NOT NULL DEFAULT '{}',
 CHECK(current_tick BETWEEN 0 AND frontier)
);
CREATE TABLE discovery (
 campaign_id uuid REFERENCES campaign ON DELETE CASCADE, entity_id text REFERENCES entity,
 at_tick integer NOT NULL, PRIMARY KEY(campaign_id,entity_id)
);
CREATE TABLE branch (
 id uuid PRIMARY KEY, campaign_id uuid REFERENCES campaign ON DELETE CASCADE,
 pivot text NOT NULL REFERENCES entity, rule_version text NOT NULL,
 parameters jsonb NOT NULL, seed bigint, created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE simulation_step (
 branch_id uuid REFERENCES branch ON DELETE CASCADE, turn integer CHECK(turn>=0),
 delta jsonb NOT NULL, PRIMARY KEY(branch_id,turn)
);
