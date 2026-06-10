"""
农历/公历月历工具 - 用于历史记录的日历视图
"""
import datetime
import calendar as cal
import zhdate


def solar_to_lunar(dt: datetime.date) -> dict:
    """公历日期转农历，返回 {year, month, day, is_leap, gan_zhi_year}"""
    try:
        d = zhdate.ZhDate.from_datetime(datetime.datetime.combine(dt, datetime.time()))
        return {
            "year": d.lunar_year,
            "month": d.lunar_month,
            "day": d.lunar_day,
            "is_leap": bool(d.leap_month),
            "gan_zhi_year": str(d.lunar_year),  # zhdate doesn't directly give gan-zhi
        }
    except Exception:
        return {"year": dt.year, "month": dt.month, "day": dt.day, "is_leap": False, "gan_zhi_year": ""}


# 天干地支
TIAN_GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]
DI_ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]
SHENG_XIAO = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"]


def gan_zhi_year(year: int) -> str:
    """年柱天干地支简写"""
    tg = (year - 4) % 10
    dz = (year - 4) % 12
    return f"{TIAN_GAN[tg]}{DI_ZHI[dz]}年"


def sheng_xiao(year: int) -> str:
    """生肖"""
    return SHENG_XIAO[(year - 4) % 12]


def get_month_calendar(year: int, month: int, record_dates: set[str]) -> list[dict]:
    """
    生成一个月的日历数据，含农历标注和记录标记。

    返回 list of week (list of day dict):
    {
        solar_day: int,      # 公历日 (1-31), 0 表示空白
        lunar_day: str,      # 农历日 ("初一"~"三十")
        lunar_month: int,    # 农历月
        is_today: bool,
        is_other_month: bool,
        has_records: bool,
        date_str: str,       # ISO 日期 "2026-05-25"
    """
    weeks = cal.monthcalendar(year, month)
    today = datetime.date.today()
    result = []

    for week in weeks:
        week_data = []
        for day in week:
            if day == 0:
                week_data.append({
                    "solar_day": 0,
                    "lunar_day": "",
                    "lunar_month": 0,
                    "is_today": False,
                    "is_other_month": True,
                    "has_records": False,
                    "date_str": "",
                })
                continue

            date_str = f"{year}-{month:02d}-{day:02d}"
            lunar = solar_to_lunar(datetime.date(year, month, day))
            lunar_day_num = lunar["day"]

            # 农历日转中文
            LUNAR_DAY_NAMES = [
                "", "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
                "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
                "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
            ]
            lunar_label = LUNAR_DAY_NAMES[lunar_day_num] if 1 <= lunar_day_num <= 30 else str(lunar_day_num)

            # 初一显示月份
            if lunar_day_num == 1:
                lunar_label = f"{lunar['month']}月"

            week_data.append({
                "solar_day": day,
                "lunar_day": lunar_label,
                "lunar_month": lunar["month"],
                "is_today": (date_str == today.isoformat()),
                "is_other_month": False,
                "has_records": date_str in record_dates,
                "date_str": date_str,
            })
        result.append(week_data)

    return result


def get_calendar_header(year: int, month: int) -> dict:
    """日历头部信息：年柱、生肖、月份"""
    gz = gan_zhi_year(year)
    sx = sheng_xiao(year)
    lunar_start = solar_to_lunar(datetime.date(year, month, 1))
    return {
        "solar_year": year,
        "solar_month": month,
        "gan_zhi_year": gz,
        "sheng_xiao": sx,
        "lunar_month_start": lunar_start["month"],
    }
