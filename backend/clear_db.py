import psycopg2
conn = psycopg2.connect(dbname='aitutor_db', user='postgres', password='12345', host='localhost')
cur = conn.cursor()
cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
tables = cur.fetchall()
print(tables)
for table in tables:
    if table[0] in ['courses', 'lessons', 'enrollments', 'lesson_completions']:
        cur.execute(f"TRUNCATE TABLE {table[0]} CASCADE")
        print(f"Truncated {table[0]}")
conn.commit()
print('Cleared tables successfully')
