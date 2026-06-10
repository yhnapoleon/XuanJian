"""
真太阳时计算模块
- 基于经度的时差: 每度差4分钟
- 均时差 (Equation of Time): 由于地球公转轨道椭圆导致的 ±15 分钟修正
- 输入: 日期 + 经度
- 输出: 真太阳时调整后的时间 (即修正后的真实子午时)
"""
import math
from datetime import date

# 东八区基准经度 (北京时间对应)
BEIJING_LON = 120.0


def day_of_year(y: int, m: int, d: int) -> int:
    """计算一年中的第几天 (1-366)"""
    days_in_month = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    if (y % 4 == 0 and y % 100 != 0) or (y % 400 == 0):
        days_in_month[2] = 29
    return sum(days_in_month[:m]) + d


def equation_of_time(doy: int) -> float:
    """
    均时差 (分钟)
    使用 Spencer 公式 (1971), 精度 ~0.5分钟
    正值 = 真太阳快于平太阳 (表快)
    """
    B = (360.0 / 365.0) * (doy - 1)
    B_rad = math.radians(B)
    eot = 229.18 * (
        0.000075
        + 0.001868 * math.cos(B_rad)
        - 0.032077 * math.sin(B_rad)
        - 0.014615 * math.cos(2 * B_rad)
        - 0.040849 * math.sin(2 * B_rad)
    )
    return eot


def calc_solar_time_offset(lon: float, doy: int) -> float:
    """
    计算真太阳时相对于北京时间的偏移量 (分钟)
    正值 = 真太阳时比北京时间晚 (需要往前调)
    负值 = 真太阳时比北京时间早 (需要往后调)

    公式: offset = (lon - 120) * 4 - eot(doy)
    """
    lon_diff_min = (lon - BEIJING_LON) * 4.0  # 经度差, 每度4分钟
    eot = equation_of_time(doy)
    return lon_diff_min - eot


def adjust_time_to_solar(
    year: int, month: int, day: int, hour: int, minute: int, lon: float
) -> tuple[int, int]:
    """
    将北京时间 (小时/分钟) 调整为真太阳时
    返回: (调整后的小时, 调整后的分钟), 可能跨日需由调用方处理
    """
    doy = day_of_year(year, month, day)
    offset_min = calc_solar_time_offset(lon, doy)

    total_min = hour * 60 + minute - offset_min
    # 限制在 0..1439 范围内 (0:00 ~ 23:59)
    total_min = total_min % 1440

    return total_min // 60, total_min % 60


def format_offset(lon: float, doy: int) -> str:
    """格式化为可读的偏移说明"""
    offset = calc_solar_time_offset(lon, doy)
    abs_val = abs(offset)
    direction = "提前" if offset > 0 else "推迟"
    minutes = int(abs_val)
    return f"真太阳时比北京时间{direction}约{minutes}分钟"


__all__ = [
    "calc_solar_time_offset",
    "adjust_time_to_solar",
    "format_offset",
    "day_of_year",
    "equation_of_time",
]
