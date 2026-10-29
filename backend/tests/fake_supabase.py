"""Supabase giả chạy trong bộ nhớ, đủ cho test không cần mạng.

Chỉ hỗ trợ các lệnh code của dự án đang dùng: table().select/insert/upsert/delete + eq / in_ / order / limit.
Không thay thế được test với Supabase thật (ví dụ không kiểm tra ràng buộc khoá ngoại), chỉ để bắt lỗi logic.
"""
import copy
import uuid
from types import SimpleNamespace


NO_ID_TABLES = {"lesson_progress", "mistake_items"}  # bảng khoá chính ghép, không có cột id


class FakeSupabase:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {}

    def table(self, name: str) -> "Query":
        return Query(self, name)

    def rows(self, name: str) -> list[dict]:
        return self.tables.setdefault(name, [])


class Query:
    def __init__(self, db: FakeSupabase, name: str):
        self.db, self.name = db, name
        self.op = "select"
        self.payload = None
        self.on_conflict: list[str] = []
        self.filters: list = []
        self.order_by: str | None = None
        self.max_rows: int | None = None

    # --- thao tác ---
    def select(self, _columns="*"):
        self.op = "select"
        return self

    def insert(self, payload):
        self.op, self.payload = "insert", payload
        return self

    def upsert(self, payload, on_conflict=""):
        self.op, self.payload = "upsert", payload
        self.on_conflict = [c.strip() for c in on_conflict.split(",") if c.strip()]
        return self

    def delete(self):
        self.op = "delete"
        return self

    # --- bộ lọc ---
    def eq(self, col, val):
        self.filters.append(lambda r: r.get(col) == val)
        return self

    def in_(self, col, vals):
        self.filters.append(lambda r: r.get(col) in vals)
        return self

    def order(self, col, desc=False):
        self.order_by = col
        return self

    def limit(self, n):
        self.max_rows = n
        return self

    # --- chạy ---
    def _match(self, row):
        return all(f(row) for f in self.filters)

    def execute(self):
        rows = self.db.rows(self.name)
        if self.op == "select":
            out = [copy.deepcopy(r) for r in rows if self._match(r)]
            if self.order_by:
                out.sort(key=lambda r: r[self.order_by])
            if self.max_rows is not None:
                out = out[: self.max_rows]
            return SimpleNamespace(data=out)
        if self.op == "delete":
            keep = [r for r in rows if not self._match(r)]
            gone = [r for r in rows if self._match(r)]
            self.db.tables[self.name] = keep
            return SimpleNamespace(data=gone)

        items = self.payload if isinstance(self.payload, list) else [self.payload]
        saved = []
        for item in items:
            item = copy.deepcopy(item)
            existing = None
            if self.op == "upsert" and self.on_conflict:
                existing = next((r for r in rows if all(r.get(c) == item.get(c) for c in self.on_conflict)), None)
            if existing is not None:
                existing.update(item)  # chỉ ghi đè các cột có trong payload, giống PostgREST
                saved.append(copy.deepcopy(existing))
            else:
                if self.name not in NO_ID_TABLES:
                    item.setdefault("id", str(uuid.uuid4()))
                rows.append(item)
                saved.append(copy.deepcopy(item))
        return SimpleNamespace(data=saved)
