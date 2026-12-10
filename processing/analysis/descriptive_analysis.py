def describe(df): return df.describe(include='all').fillna('').astype(str)
