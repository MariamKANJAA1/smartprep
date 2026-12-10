def missing_summary(df):
 return df.isna().agg(['sum','mean']).T.rename(columns={'sum':'nombre','mean':'fraction'})
