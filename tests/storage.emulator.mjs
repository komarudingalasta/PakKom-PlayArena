// Local demo project only. No credentials or production endpoints.
import assert from 'node:assert/strict';

const bucket = 'http://127.0.0.1:19732/v0/b/demo-pq.appspot.com/o';
const path = 'rooms/ABC123/teams/teamA/avatar.jpg';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const claims = {
  aud: 'demo-pq', iss: 'https://securetoken.google.com/demo-pq',
  iat: 1, exp: 4102444800, user_id: 'teamA', sub: 'teamA'
};
const token = provider => [
  encode({alg:'none', typ:'JWT'}),
  encode({...claims, firebase: {sign_in_provider:provider, identities:{}}}), ''
].join('.');

async function check(actor, auth, action, expected) {
  const headers = auth ? {Authorization: 'Bearer ' + auth} : {};
  let url = bucket + '/' + encodeURIComponent(path);
  let method = 'GET', body;
  if (action === 'list') url = bucket;
  if (action === 'delete') method = 'DELETE';
  if (action === 'download') url += '?alt=media';
  if (action === 'create' || action === 'overwrite') {
    const name = action === 'create' ? path + '.new' : path;
    url = bucket + '?name=' + encodeURIComponent(name);
    method = 'POST';
    headers['X-Goog-Upload-Protocol'] = 'multipart';
    headers['Content-Type'] = 'multipart/related; boundary=pqboundary';
    const meta = {name, contentType:'image/jpeg', metadata:{ownerUid:'teamA'}};
    body = ['--pqboundary','Content-Type: application/json; charset=utf-8','',
      JSON.stringify(meta),'--pqboundary','Content-Type: image/jpeg','','fixture',
      '--pqboundary--',''].join('\r\n');
  }
  const response = await fetch(url, {method, headers, body, redirect:'error'});
  const text = await response.text();
  assert.equal(response.status, expected, actor + ' ' + action + ' ' + response.status + ' ' + text);
  if (action === 'download' && expected === 200) assert.equal(text, 'fixture');
}

await check('emulator fixture', 'owner', 'overwrite', 200);
for (const [actor, auth] of [['guest', null], ['anonymous', token('anonymous')], ['signed in', token('password')]]) {
  for (const action of ['metadata','download','list','create','overwrite','delete']) {
    await check(actor, auth, action, 403);
  }
  console.log(actor + ' denied for all six operations');
}
await check('fixture intact', 'owner', 'download', 200);
