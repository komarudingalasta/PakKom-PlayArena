import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,cpSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const configPath=process.argv[2], output=resolve(process.argv[3]||'../playarena-preview');
if(!configPath)throw Error('Supply a separate Firebase web config JSON file');
const config=JSON.parse(readFileSync(configPath,'utf8'));
for(const key of ['apiKey','authDomain','databaseURL','projectId','appId'])if(typeof config[key]!=='string'||!config[key].trim())throw Error('Missing '+key);
const production='pakkom-quizbuzz';
if(JSON.stringify(config).toLowerCase().includes(production))throw Error('Production Firebase is forbidden in preview');
if(!/^[a-z0-9-]+$/.test(config.projectId))throw Error('Invalid project ID');
const db=new URL(config.databaseURL);
if(db.protocol!=='https:'||!['firebaseio.com','firebasedatabase.app'].some(s=>db.hostname.endsWith('.'+s))||!(db.hostname.startsWith(config.projectId+'-')||db.hostname===config.projectId+'.firebaseio.com'))throw Error('Database must belong to the preview project');
if(config.authDomain!==config.projectId+'.firebaseapp.com')throw Error('Auth domain must belong to preview project');
if(existsSync(output))throw Error('Output directory must not exist');
mkdirSync(output,{recursive:true});
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
for(const file of files){
 if(!/^(index\.html|app\.js|style\.css|styles\.css|manifest\.json|sw\.js|assets\/|src\/|sounds\/)/.test(file))continue;
 const target=resolve(output,file);mkdirSync(dirname(target),{recursive:true});cpSync(file,target);
}
writeFileSync(resolve(output,'firebase-config.js'),'export const firebaseConfig = '+JSON.stringify(config,null,2)+';\n');
console.log('Isolated preview package:',output);
