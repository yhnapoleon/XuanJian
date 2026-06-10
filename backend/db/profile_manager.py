"""
用户画像管理器 —— 爻光穷观阵的档案系统
"""
import json
from db.models import UserProfile, RelatedPerson
from db.session import get_session


def get_profile(user_id: str = "default") -> dict | None:
    """获取用户画像"""
    db = get_session()
    try:
        row = db.query(UserProfile).filter_by(user_id=user_id).first()
        if not row:
            return None
        profile = {
            "name": row.name,
            "occupation": row.occupation,
            "hobbies": row.hobbies,
            "goals": row.goals,
            "relationship": row.relationship,
        }
        if row.extra_json:
            extra = json.loads(row.extra_json)
            if "birth" in extra:
                profile["birth"] = extra["birth"]
            # 合并其他 extra 字段（除 birth 外）
            for k, v in extra.items():
                if k != "birth":
                    profile[k] = v
        return {k: v for k, v in profile.items() if v}
    finally:
        db.close()


def save_profile(user_id: str, updates: dict) -> dict:
    """保存/更新用户画像，返回更新后的完整画像"""
    db = get_session()
    try:
        row = db.query(UserProfile).filter_by(user_id=user_id).first()
        if not row:
            row = UserProfile(user_id=user_id)
            db.add(row)

        if "name" in updates:
            row.name = updates["name"]
        # bazi 不再存入档案，由 sessions 表管理卜测记录
        # birth 原始出生数据存入 extra_json
        if "birth" in updates:
            existing = json.loads(row.extra_json) if row.extra_json else {}
            existing["birth"] = updates["birth"]
            row.extra_json = json.dumps(existing, ensure_ascii=False)
        if "occupation" in updates:
            row.occupation = updates["occupation"]
        if "hobbies" in updates:
            row.hobbies = updates["hobbies"]
        if "goals" in updates:
            row.goals = updates["goals"]
        if "relationship" in updates:
            row.relationship = updates["relationship"]

        db.commit()

        # 返回完整画像
        result = {
            "name": row.name,
            "occupation": row.occupation,
            "hobbies": row.hobbies,
            "goals": row.goals,
            "relationship": row.relationship,
        }
        if row.extra_json:
            extra = json.loads(row.extra_json)
            if "birth" in extra:
                result["birth"] = extra["birth"]
            for k, v in extra.items():
                if k != "birth":
                    result[k] = v
        return {k: v for k, v in result.items() if v}
    finally:
        db.close()


def apply_update_from_message(user_id: str, user_message: str) -> list[str]:
    """
    根据用户消息自动检测并标记画像更新。
    检测到后更新 DB，让 LLM 在对话中自然提取并确认。
    返回检测到的字段名列表。
    """
    from persona.yaoguang import UPDATE_TRIGGERS

    detected_fields = []
    for field, config in UPDATE_TRIGGERS.items():
        if any(kw in user_message for kw in config["keywords"]):
            detected_fields.append(field)

    return detected_fields


def delete_profile(user_id: str) -> bool:
    """删除用户画像"""
    db = get_session()
    try:
        row = db.query(UserProfile).filter_by(user_id=user_id).first()
        if row:
            db.delete(row)
            db.commit()
            return True
        return False
    finally:
        db.close()


# ════════════════════════════════════════
# 关联人员（家人/对象）管理
# ════════════════════════════════════════

def get_related_persons(user_id: str = "default") -> list[dict]:
    """获取所有关联人员"""
    db = get_session()
    try:
        rows = db.query(RelatedPerson).filter_by(user_id=user_id).order_by(RelatedPerson.id).all()
        result = []
        for r in rows:
            item = {
                "id": r.id,
                "name": r.name,
                "relationship": r.relationship,
                "notes": r.notes,
            }
            if r.birth_json:
                item["birth"] = json.loads(r.birth_json)
            result.append(item)
        return result
    finally:
        db.close()


def add_related_person(user_id: str, data: dict) -> dict:
    """添加关联人员"""
    db = get_session()
    try:
        person = RelatedPerson(
            user_id=user_id,
            name=data["name"],
            relationship=data["relationship"],
            birth_json=json.dumps(data.get("birth"), ensure_ascii=False) if data.get("birth") else None,
            notes=data.get("notes"),
        )
        db.add(person)
        db.commit()
        db.refresh(person)
        return _person_to_dict(person)
    finally:
        db.close()


def update_related_person(person_id: int, data: dict, user_id: str = "default") -> dict | None:
    """更新关联人员"""
    db = get_session()
    try:
        person = db.query(RelatedPerson).filter_by(id=person_id, user_id=user_id).first()
        if not person:
            return None
        if "name" in data:
            person.name = data["name"]
        if "relationship" in data:
            person.relationship = data["relationship"]
        if "birth" in data:
            person.birth_json = json.dumps(data["birth"], ensure_ascii=False) if data["birth"] else None
        if "notes" in data:
            person.notes = data["notes"]
        db.commit()
        db.refresh(person)
        return _person_to_dict(person)
    finally:
        db.close()


def delete_related_person(person_id: int, user_id: str = "default") -> bool:
    """删除关联人员"""
    db = get_session()
    try:
        person = db.query(RelatedPerson).filter_by(id=person_id, user_id=user_id).first()
        if person:
            db.delete(person)
            db.commit()
            return True
        return False
    finally:
        db.close()


def _person_to_dict(person) -> dict:
    item = {"id": person.id, "name": person.name, "relationship": person.relationship, "notes": person.notes}
    if person.birth_json:
        item["birth"] = json.loads(person.birth_json)
    return item
