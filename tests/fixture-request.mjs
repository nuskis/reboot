import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {hashSync} from 'bcryptjs';
import {createApi} from '../sync.js';
import {URL,PUBLIC_KEY} from '../sync-config.js';
const email='reboot-040-ci-'+process.env.GITHUB_RUN_ID+'-'+process.env.GITHUB_RUN_ATTEMPT+'@example.invalid';
const password=randomBytes(32).toString('base64url');
const hash=hashSync(password,12);
const context='reboot-synthetic-fixture/'+process.env.GITHUB_RUN_ID+'/'+process.env.GITHUB_RUN_ATTEMPT;
const res=await fetch('https://api.github.com/repos/'+process.env.GITHUB_REPOSITORY+'/statuses/'+process.env.GITHUB_SHA,{
 method:'POST',headers:{Authorization:'Bearer '+process.env.GH_TOKEN,'Content-Type':'application/json','User-Agent':'reboot-ci'},body:JSON.stringify({state:'pending',context,description:hash})
});
if(!res.ok)throw Error('No se pudo solicitar la cuenta sintética: '+res.status);
const api=createApi(URL,PUBLIC_KEY);
for(let attempt=0;attempt<90;attempt++){
 try{
   const session=await api.login(email,password);
   if(await api.get(session)!==null)throw Error('La cuenta sintética no está vacía');
   writeFileSync(process.env.REBOOT_TEST_ACCOUNT_FILE,JSON.stringify({uid:session.user.id,email,password}),{mode:0o600});
   await api.logout(session.access_token);
   console.log('Cuenta sintética disponible.');
   process.exit(0);
 }catch(e){if(e.message==='La cuenta sintética no está vacía')throw e;}
 await new Promise(r=>setTimeout(r,5000));
}
throw Error('La cuenta sintética no se aprovisionó en el tiempo previsto.');
