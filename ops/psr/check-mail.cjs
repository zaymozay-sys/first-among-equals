'use strict';
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
async function check(){
  if(process.getuid()!==0)throw Error();
  const dir='/etc/psr-api';
  const pass=execFileSync('systemd-ask-password',['Timeweb noreply@wipgame.ru'],{encoding:'utf8'}).trim();
  if(!pass)throw Error();
  const mail=require('nodemailer').createTransport({
    host:'smtp.timeweb.ru',port:465,secure:true,auth:{user:'noreply@wipgame.ru',pass},
    connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000
  });
  await mail.verify();
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const tmp=fs.mkdtempSync(dir+'/verify-');
  try{
    fs.writeFileSync(tmp+'/smtp',pass,{mode:0o600,flag:'wx'});
    fs.renameSync(tmp+'/smtp',dir+'/smtp');
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
  console.log('SMTP verified. Credential saved for both games.');
}
check().catch(()=>{console.error('SMTP configuration failed');process.exitCode=1});
