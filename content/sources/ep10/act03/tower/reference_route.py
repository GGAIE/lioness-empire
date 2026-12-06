def reception(a, threshold, delay_secured, terminal=False):
    if terminal or not delay_secured: return 'BLOCKED'
    if type(a) is not int or not 0 <= a <= 7: raise ValueError('invalid A')
    if type(threshold) is not int or not 1 <= threshold <= 7: raise ValueError('authoritative threshold required')
    return 'ALINDA' if a >= threshold else 'KAZIMIR_LETTER'

def act04_after_intrusion(reception_state, t, intrusion):
    if not intrusion: raise ValueError('T gate must follow intrusion')
    if reception_state not in ('ALINDA','KAZIMIR_LETTER'): raise ValueError('invalid reception')
    if type(t) is not int or not 0 <= t <= 6: raise ValueError('invalid T')
    if t == 0: return 'FORCED'
    return 'COUNTEROFFENSIVE' if reception_state == 'ALINDA' else 'SOUTHERN_DEFENSE'
