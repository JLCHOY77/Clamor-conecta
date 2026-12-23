import {query} from '../../db/postgres';

export async function passwordChangeState(identityId: string, lock = false) {
  const [row] = await query<{ state: 'preparing' | 'required' }>(
    'SELECT state FROM private.password_changes WHERE identity_id=$1' + (lock ? ' FOR UPDATE' : ''), [identityId],
  );
  return row?.state;
}
