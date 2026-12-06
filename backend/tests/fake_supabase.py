"""Supabase giả trong bộ nhớ để test API mà không cần mạng hay key thật.

Hỗ trợ đúng những gì code đang dùng: select/insert/update/upsert/delete, eq, in_, is_, gte, order, limit, range, count.
Đặt FakeSupabase.max_rows để giả lập giới hạn số dòng mỗi lần hỏi của Supabase (mặc định không giới hạn).
"""
import itertools
import uuid


class _Result:
    def __init__(self, data, count=None):
        self.data = data
        self.count = count


class _Query:
    def __init__(self, db, table):
        self.db, self.table, self.filters, self.op = db, table, [], "select"
        self.order_by, self.desc, self.n, self.want_count, self.payload, self.conflict = None, False, None, False, None, None
        self.offset = 0

    # ----- thao tác
    def select(self, *_cols, count=None):
        self.op, self.want_count = "select", count == "exact"
        return self

    def insert(self, payload):
        self.op, self.payload = "insert", payload
        return self

    def update(self, payload):
        self.op, self.payload = "update", payload
        return self

    def upsert(self, payload, on_conflict=None):
        self.op, self.payload, self.conflict = "upsert", payload, on_conflict
        return self

    def delete(self):
        self.op = "delete"
        return self

    # ----- bộ lọc
    def eq(self, col, val):
        self.filters.append(lambda r: r.get(col) == val)
        return self

    def in_(self, col, vals):
        self.filters.append(lambda r: r.get(col) in vals)
        return self

    def is_(self, col, val):
        self.filters.append(lambda r: r.get(col) is None if val == "null" else r.get(col) == val)
        return self

    def gte(self, col, val):
        self.filters.append(lambda r: str(r.get(col)) >= str(val))
        return self

    def order(self, col, desc=False):
        self.order_by, self.desc = col, desc
        return self

    def limit(self, n):
        self.n = n
        return self

    def range(self, start, end):
        self.offset, self.n = start, end - start + 1
        return self

    def maybe_single(self):
        self.single = True
        return self

    # ----- chạy
    def _match(self, row):
        return all(f(row) for f in self.filters)

    def execute(self):
        rows = self.db.tables.setdefault(self.table, [])
        if self.op == "insert":
            items = self.payload if isinstance(self.payload, list) else [self.payload]
            out = []
            for item in items:
                row = {**self.db.defaults.get(self.table, {}), **item}
                row.setdefault("id", str(uuid.uuid4()))
                row.setdefault("created_at", f"2026-10-29T{next(self.db.clock):08d}")
                rows.append(row)
                out.append(row)
            return _Result(out)
        if self.op == "upsert":
            items = self.payload if isinstance(self.payload, list) else [self.payload]
            keys = (self.conflict or "id").split(",")
            out = []
            for item in items:
                found = next((r for r in rows if all(r.get(k) == item.get(k) for k in keys)), None)
                if found:
                    found.update(item)
                    out.append(found)
                else:
                    row = {**self.db.defaults.get(self.table, {}), **item}
                    row.setdefault("id", str(uuid.uuid4()))
                    rows.append(row)
                    out.append(row)
            return _Result(out)
        matched = [r for r in rows if self._match(r)]
        if self.op == "update":
            for r in matched:
                r.update(self.payload)
            return _Result(matched)
        if self.op == "delete":
            self.db.tables[self.table] = [r for r in rows if not self._match(r)]
            return _Result(matched)
        if self.order_by:
            matched = sorted(matched, key=lambda r: str(r.get(self.order_by)), reverse=self.desc)
        count = len(matched) if self.want_count else None
        matched = matched[self.offset :]
        if self.n is not None:
            matched = matched[: self.n]
        if self.db.max_rows is not None:
            matched = matched[: self.db.max_rows]
        if getattr(self, "single", False):
            return _Result(dict(matched[0]), count) if matched else None
        return _Result([dict(r) for r in matched], count)


class FakeSupabase:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {}
        self.clock = itertools.count(1)
        self.max_rows = None
        # giá trị mặc định như trong schema.sql
        self.defaults = {
            "lesson_progress": {
                "vocab_done": False, "kanji_done": False, "grammar_done": False,
                "practice_done": False, "best_ratio": None, "completed_at": None,
            },
            "mistake_items": {"wrong_count": 1, "correct_streak": 0, "resolved_at": None, "last_wrong_at": "2026-10-29"},
            "quiz_attempts": {"finished_at": None},
        }

    def table(self, name):
        return _Query(self, name)
