"""配置管理"""
import tomllib
from pathlib import Path
from dataclasses import dataclass, field


@dataclass
class ApiConfig:
    base_url: str = "https://api.deepseek.com"
    api_key: str = ""
    model: str = "deepseek-v4-pro"


@dataclass
class EmbeddingConfig:
    enabled: bool = False


@dataclass
class ServerConfig:
    host: str = "127.0.0.1"
    port: int = 9876


@dataclass
class DbConfig:
    path: str = "data/xuanjian.db"


@dataclass
class AppConfig:
    api: ApiConfig = field(default_factory=ApiConfig)
    embedding: EmbeddingConfig = field(default_factory=EmbeddingConfig)
    server: ServerConfig = field(default_factory=ServerConfig)
    db: DbConfig = field(default_factory=DbConfig)


_config: AppConfig | None = None


def load_config(config_path: str | None = None) -> AppConfig:
    global _config
    if _config is not None:
        return _config

    if config_path is None:
        config_path = Path(__file__).parent.parent / "config.toml"

    try:
        with open(config_path, "rb") as f:
            raw = tomllib.load(f)
    except FileNotFoundError:
        raw = {}

    _config = AppConfig(
        api=ApiConfig(**raw.get("api", {})),
        embedding=EmbeddingConfig(**raw.get("embedding", {})),
        server=ServerConfig(**raw.get("server", {})),
        db=DbConfig(**raw.get("db", {})),
    )
    return _config


def get_config() -> AppConfig:
    if _config is None:
        return load_config()
    return _config
