// Fragments are never deployed individually. Unknown roots default to deny.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const source = async name => JSON.parse(await readFile(new URL('./rules/'+name+'.json',import.meta.url)));
const rules = {'.read':false,'.write':false};
function merge(target,fragment){
  for(const [key,value] of Object.entries(fragment)){
    if(Object.hasOwn(target,key)) throw Error('Duplicate rules path '+key);
    target[key]=value;
  }
}
const room = await source('room');
merge(room,await source('teams'));
merge(room,await source('buzzer'));
rules.rooms = {$code:room};
merge(rules,await source('projector'));
merge(rules,await source('games'));
const file=new URL('../database.rules.json',import.meta.url);
const content=JSON.stringify({rules},null,2)+'\n';
if(process.argv.includes('--check')){
  assert.equal(await readFile(file,'utf8'),content,'Regenerate database.rules.json before release');
}else await writeFile(file,content);
