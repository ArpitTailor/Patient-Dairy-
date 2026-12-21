from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError


def next_sequence(db, doctor_id, scope: str, initial_value: int = 0, seed_fn=None) -> int:
    """
    Atomically increment and return the next sequence integer for a doctor + scope.
    Seeds the counter from existing records once (via seed_fn) so legacy data never collides.
    """
    counter_id = f"{doctor_id}:{scope}"
    existing = db.counters.find_one({"_id": counter_id})
    if existing is None:
        seed_val = int(seed_fn()) if callable(seed_fn) else int(initial_value)
        try:
            db.counters.insert_one({"_id": counter_id, "doctor_id": doctor_id, "scope": scope, "seq": seed_val})
        except DuplicateKeyError:
            # Another concurrent request already initialized this counter
            pass

    updated = db.counters.find_one_and_update(
        {"_id": counter_id},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(updated["seq"])
