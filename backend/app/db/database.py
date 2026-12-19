"""SQLite WAL persistence layer for CV cache, astronaut sessions, joins, and peer reviews."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.schemas.models import ALL_ROLES, AstronautPass, JoinStatus, PeerReviewItem, RoleType


class Database:
    """Connection-per-operation SQLite helper configured with WAL mode."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        if db_path != ":memory:":
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path, timeout=15.0)
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA foreign_keys=ON;")
            conn.execute("PRAGMA busy_timeout=5000;")
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self) -> None:
        """Create schema tables and indexes if they do not exist."""
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS cv_cache (
                    file_hash TEXT PRIMARY KEY,
                    extracted_json TEXT NOT NULL,
                    model_name TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS astronauts (
                    astronaut_id TEXT PRIMARY KEY,
                    pass_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS join_requests (
                    astronaut_id TEXT NOT NULL,
                    crew_id TEXT NOT NULL,
                    status TEXT NOT NULL,
                    matched_role TEXT,
                    note TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (astronaut_id, crew_id),
                    FOREIGN KEY (astronaut_id) REFERENCES astronauts(astronaut_id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS peer_reviews (
                    review_id TEXT PRIMARY KEY,
                    astronaut_id TEXT NOT NULL,
                    reviewer_name TEXT NOT NULL,
                    mission_name TEXT NOT NULL,
                    deadline_score INTEGER NOT NULL,
                    contribution_score INTEGER NOT NULL,
                    communication_score INTEGER NOT NULL,
                    weighted_score REAL NOT NULL,
                    dropped_out INTEGER NOT NULL DEFAULT 0,
                    comment TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (astronaut_id) REFERENCES astronauts(astronaut_id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_join_requests_astronaut
                    ON join_requests(astronaut_id);

                CREATE INDEX IF NOT EXISTS idx_peer_reviews_astronaut
                    ON peer_reviews(astronaut_id, created_at);
                """
            )

    def check_health(self) -> bool:
        """Return True if SQLite responds to a lightweight probe query."""
        try:
            with self._connect() as conn:
                row = conn.execute("SELECT 1 AS ok;").fetchone()
                return bool(row and row["ok"] == 1)
        except sqlite3.Error:
            return False

    # --- CV SHA-256 Cache ---

    def get_cv_cache(self, file_hash: str) -> dict[str, Any] | None:
        """Return cached extraction payload for a PDF SHA-256 hash, if present."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT extracted_json, model_name, created_at FROM cv_cache WHERE file_hash = ?;",
                (file_hash,),
            ).fetchone()
        if row is None:
            return None
        payload = json.loads(row["extracted_json"])
        payload.setdefault("model_name", row["model_name"])
        return payload

    def set_cv_cache(
        self,
        file_hash: str,
        extracted_payload: dict[str, Any],
        model_name: str,
    ) -> None:
        """Persist extraction payload keyed by SHA-256 hash."""
        now = datetime.now(UTC).isoformat()
        serialized = json.dumps(extracted_payload, ensure_ascii=False)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO cv_cache (file_hash, extracted_json, model_name, created_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(file_hash) DO UPDATE SET
                    extracted_json = excluded.extracted_json,
                    model_name = excluded.model_name,
                    created_at = excluded.created_at;
                """,
                (file_hash, serialized, model_name, now),
            )

    # --- Astronaut Sessions ---

    def save_astronaut(self, astronaut_pass: AstronautPass) -> None:
        """Insert or update an AstronautPass session."""
        now = datetime.now(UTC).isoformat()
        serialized = astronaut_pass.model_dump_json()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO astronauts (astronaut_id, pass_json, created_at, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(astronaut_id) DO UPDATE SET
                    pass_json = excluded.pass_json,
                    updated_at = excluded.updated_at;
                """,
                (astronaut_pass.astronaut_id, serialized, now, now),
            )

    def get_astronaut(self, astronaut_id: str) -> AstronautPass | None:
        """Load an AstronautPass by session ID."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT pass_json FROM astronauts WHERE astronaut_id = ?;",
                (astronaut_id,),
            ).fetchone()
        if row is None:
            return None
        return AstronautPass.model_validate_json(row["pass_json"])

    def count_astronauts_by_primary_role(self) -> dict[RoleType, int]:
        """Count onboarded astronauts grouped by primary_role."""
        counts: dict[RoleType, int] = {role: 0 for role in ALL_ROLES}
        with self._connect() as conn:
            rows = conn.execute("SELECT pass_json FROM astronauts;").fetchall()
        for row in rows:
            try:
                data = json.loads(row["pass_json"])
            except json.JSONDecodeError:
                continue
            role = data.get("primary_role")
            if role in counts:
                counts[role] += 1
        return counts

    # --- Session-Scoped Join Requests ---

    def upsert_join_request(
        self,
        astronaut_id: str,
        crew_id: str,
        status: JoinStatus,
        matched_role: RoleType | None,
        note: str,
    ) -> None:
        """Record or update a crew join request scoped to one astronaut session."""
        now = datetime.now(UTC).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO join_requests (
                    astronaut_id, crew_id, status, matched_role, note, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(astronaut_id, crew_id) DO UPDATE SET
                    status = excluded.status,
                    matched_role = excluded.matched_role,
                    note = excluded.note,
                    created_at = excluded.created_at;
                """,
                (astronaut_id, crew_id, status, matched_role, note, now),
            )

    def get_join_requests_for_astronaut(self, astronaut_id: str) -> dict[str, dict[str, Any]]:
        """Return all crew join records belonging exclusively to this astronaut_id."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT crew_id, status, matched_role, note, created_at
                FROM join_requests
                WHERE astronaut_id = ?;
                """,
                (astronaut_id,),
            ).fetchall()
        return {
            row["crew_id"]: {
                "status": row["status"],
                "matched_role": row["matched_role"],
                "note": row["note"],
                "created_at": row["created_at"],
            }
            for row in rows
        }

    # --- Peer Reviews ---

    def insert_peer_review(self, review: PeerReviewItem) -> None:
        """Persist a peer review record."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO peer_reviews (
                    review_id,
                    astronaut_id,
                    reviewer_name,
                    mission_name,
                    deadline_score,
                    contribution_score,
                    communication_score,
                    weighted_score,
                    dropped_out,
                    comment,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    review.review_id,
                    review.astronaut_id,
                    review.reviewer_name,
                    review.mission_name,
                    review.deadline_score,
                    review.contribution_score,
                    review.communication_score,
                    review.weighted_score,
                    1 if review.dropped_out else 0,
                    review.comment,
                    review.created_at,
                ),
            )

    def get_peer_reviews(self, astronaut_id: str) -> list[PeerReviewItem]:
        """Return peer reviews for an astronaut ordered newest first."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT
                    review_id,
                    astronaut_id,
                    reviewer_name,
                    mission_name,
                    deadline_score,
                    contribution_score,
                    communication_score,
                    weighted_score,
                    dropped_out,
                    comment,
                    created_at
                FROM peer_reviews
                WHERE astronaut_id = ?
                ORDER BY created_at DESC, rowid DESC;
                """,
                (astronaut_id,),
            ).fetchall()
        return [
            PeerReviewItem(
                review_id=row["review_id"],
                astronaut_id=row["astronaut_id"],
                reviewer_name=row["reviewer_name"],
                mission_name=row["mission_name"],
                deadline_score=row["deadline_score"],
                contribution_score=row["contribution_score"],
                communication_score=row["communication_score"],
                weighted_score=row["weighted_score"],
                dropped_out=bool(row["dropped_out"]),
                comment=row["comment"],
                created_at=row["created_at"],
            )
            for row in rows
        ]
