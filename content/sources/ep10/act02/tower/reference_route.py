def act02(s,f):
    if not isinstance(s,int) or not isinstance(f,int) or min(s,f)<0:
        raise ValueError('invalid counters')
    return 'A' if s>0 else 'B' if f>0 else 'C'
def next_route(s,f,t,a,threshold):
    if act02(s,f)=='C': return 'XIII'
    if t==0: return 'FORCED'
    if threshold is None: raise ValueError('authoritative A threshold required')
    return 'COUNTEROFFENSIVE' if a>=threshold else 'SOUTHERN_DEFENSE'
