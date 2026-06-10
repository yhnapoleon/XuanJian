import sys; sys.path.insert(0,'backend')
from divination.ziwei import calc_ziwei, DIZHI

r1 = calc_ziwei(1990, 5, 15, 12, "男")
r2 = calc_ziwei(1995, 8, 8, 12, "男")

print("TC-01 daxian direction:")
dzs = [d["dz"] for d in r1["daxian"]]
print("  " + " → ".join(dzs))
print("  (顺行)" if dzs == ['亥','子','丑','寅','卯','辰','巳','午','未','申','酉','戌'] else "  (NOT 顺行!)")

print()
print("TC-02 daxian direction:")
dzs = [d["dz"] for d in r2["daxian"]]
print("  " + " → ".join(dzs))
print("  (逆行)" if dzs == ['寅','丑','子','亥','戌','酉','申','未','午','巳','辰','卯'] else "  (NOT 逆行!)")

# Also check ziwei
print()
print("TC-01 ziwei at palace:")
for p in r1["palaces"]:
    if "紫微" in p.get("main_stars", []):
        print(f"  {p['name']}({p['dz']}) ← 紫微 here")

print()
print("TC-02 ziwei at palace:")
for p in r2["palaces"]:
    if "紫微" in p.get("main_stars", []):
        print(f"  {p['name']}({p['dz']}) ← 紫微 here")

# TC-03/04
r3 = calc_ziwei(1995, 8, 8, 0, "女", 30)
r4 = calc_ziwei(1995, 8, 8, 23, "女", 30)
for label, r in [("TC-03", r3), ("TC-04", r4)]:
    print(f"\n{label} ming={r['ming_gong']}")
    for p in r["palaces"]:
        if "紫微" in p.get("main_stars", []):
            print(f"  {label} 紫微 at {p['name']}({p['dz']})")

# TC-07,08
for label, y,m,d,h in [("TC-07",2001,2,23,12),("TC-08",2001,2,22,12)]:
    r = calc_ziwei(y,m,d,h,"男")
    print(f"\n{label}: ming={r['ming_gong']}")
    for p in r["palaces"]:
        if "紫微" in p.get("main_stars", []):
            print(f"  {label} 紫微 at {p['name']}({p['dz']})")
