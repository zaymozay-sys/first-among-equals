'use strict';

const {randomBytes,scrypt,timingSafeEqual} = require('node:crypto');
const {promisify} = require('node:util');
const derive = promisify(scrypt);
const options = {N:65536,r:8,p:2,maxmem:80*1024*1024};
const username = value => typeof value==='string' && /^[a-zA-Z0-9_-]{3,24}$/.test(value) ? value.toLowerCase() : null;
const validPassword = value => typeof value==='string' && value.length>=12 && Buffer.byteLength(value)<=128;

async function hashPassword(password,salt=randomBytes(16).toString('hex')) {
  return {salt,hash:(await derive(password,salt,32,options)).toString('hex')};
}
async function verifyPassword(password,account) {
  const {hash} = await hashPassword(password,account?.salt || '00000000000000000000000000000000');
  return timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(account?.hash || '0'.repeat(64),'hex')) && !!account;
}
async function readCredentials(req) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes>1024) return null;
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const name = username(body.username);
    return name && validPassword(body.password) ? {name,password:body.password} : null;
  } catch { return null; }
}

module.exports = {hashPassword,verifyPassword,readCredentials};
