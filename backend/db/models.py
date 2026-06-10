"""数据库模型"""
import sqlalchemy as sa
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from datetime import datetime


class Base(DeclarativeBase):
    pass


class Session(Base):
    """占卜会话"""
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(sa.Text, primary_key=True)
    user_id: Mapped[str] = mapped_column(sa.Text, default="default", index=True)
    method: Mapped[str] = mapped_column(sa.Text)           # meihua / liuyao / bazi / lingqian / ziwei
    question: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    hexagram_json: Mapped[str | None] = mapped_column(sa.Text, nullable=True)  # 卦象 JSON
    target_date: Mapped[str | None] = mapped_column(sa.Text, nullable=True)     # 测算指向日期 (ISO: 2026-05-25)
    target_start: Mapped[str | None] = mapped_column(sa.Text, nullable=True)    # 日期范围起始
    target_end: Mapped[str | None] = mapped_column(sa.Text, nullable=True)      # 日期范围结束
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime, default=datetime.utcnow
    )


class ChatMessage(Base):
    """对话消息"""
    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(sa.Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(sa.Text, sa.ForeignKey("sessions.id"))
    role: Mapped[str] = mapped_column(sa.Text)             # user / assistant
    content: Mapped[str] = mapped_column(sa.Text)
    sources: Mapped[str | None] = mapped_column(sa.Text, nullable=True)  # 引用的经典来源
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime, default=datetime.utcnow
    )


class UserPreference(Base):
    """用户偏好"""
    __tablename__ = "preferences"

    id: Mapped[int] = mapped_column(sa.Integer, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(sa.Text, unique=True)
    value: Mapped[str] = mapped_column(sa.Text)


class UserProfile(Base):
    """用户画像数据库 —— 爻光的穷观阵档案"""
    __tablename__ = "user_profiles"

    id: Mapped[int] = mapped_column(sa.Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(sa.Text, index=True, default="default")
    name: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    bazi_json: Mapped[str | None] = mapped_column(sa.Text, nullable=True)  # 八字排盘结果
    occupation: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    hobbies: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    goals: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    relationship: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    extra_json: Mapped[str | None] = mapped_column(sa.Text, nullable=True)  # 额外灵活字段
    created_at: Mapped[datetime] = mapped_column(sa.DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class RelatedPerson(Base):
    """关联人员档案 —— 家人/对象等录入穷观阵"""
    __tablename__ = "related_persons"

    id: Mapped[int] = mapped_column(sa.Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(sa.Text, default="default")
    name: Mapped[str] = mapped_column(sa.Text)
    relationship: Mapped[str] = mapped_column(sa.Text)  # 与你的关系：父母/伴侣/子女/朋友
    birth_json: Mapped[str | None] = mapped_column(sa.Text, nullable=True)  # {year,month,day,hour,minute,gender,lon,lat,locationName}
    notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)  # 备注
    created_at: Mapped[datetime] = mapped_column(sa.DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class UserAccount(Base):
    """本地账户"""
    __tablename__ = "user_accounts"

    id: Mapped[str] = mapped_column(sa.Text, primary_key=True)
    username: Mapped[str] = mapped_column(sa.Text, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(sa.Text)
    api_base_url: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    api_key: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    api_model: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class AuthSession(Base):
    """本地登录态"""
    __tablename__ = "auth_sessions"

    token: Mapped[str] = mapped_column(sa.Text, primary_key=True)
    user_id: Mapped[str] = mapped_column(sa.Text, sa.ForeignKey("user_accounts.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime, default=datetime.utcnow)
