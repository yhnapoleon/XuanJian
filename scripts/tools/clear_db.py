import sqlite3
db = sqlite3.connect(r'C:\Users\13736\.qclaw\workspace\xuanjian\backend\data\xuanjian.db')
tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")]
print("Tables:", tables)
for t in ['chat_messages','sessions','user_profiles']:
    if t in tables:
        c = db.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0]
        print(f'{t}: {c} rows')
db.execute('DELETE FROM chat_messages')
db.execute('DELETE FROM sessions')
db.execute('DELETE FROM user_profiles')
db.commit()
db.execute('VACUUM')
print('Cleared all 3 tables')
db.close()
