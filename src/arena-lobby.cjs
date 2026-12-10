'use strict';

const fs = require('node:fs');
const path = require('node:path');

const unavailable = "make('p',{class:'psr-section-status'},'Сетевой режим ещё не подключён. Ботов вместо живых соперников не подставляем.')";
const entry = "make('a',{id:'psr-online-'+id,class:'psr-small-action',href:'/?mode='+id},'Войти на арену')";
const mime = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.svg':'image/svg+xml', '.ico':'image/x-icon', '.woff2':'font/woff2', '.woff':'font/woff',
  '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.wav':'audio/wav'
};

function createLobbyHandler(directory) {
  const root = fs.realpathSync(directory);
  const sources = [
    fs.readFileSync(path.join(root,'index.html'),'utf8'),
    fs.readFileSync(path.join(root,'psr-battle-host.js'),'utf8')
  ];
  if (sources[1].split(unavailable).length!==2) throw new Error('Unsupported pinned PSR lobby build');
  const host = sources[1].replace(unavailable,entry);
  return async function lobby(pathname,res) {
    if (pathname==='/game') { res.writeHead(308,{location:'/game/'}).end(); return; }
    const file = pathname.slice('/game/'.length) || 'index.html';
    if (!/^(?:(?:art|css|fonts|icons|js)\/[A-Za-z0-9_./-]+|index\.html|psr-[a-z-]+\.(?:js|css))$/.test(file) ||
        file.split('/').some(part=>part==='.'||part==='..') || !Object.hasOwn(mime,path.extname(file))) {
      res.writeHead(404).end();
      return;
    }
    let contents;
    if (file==='index.html') contents = sources[0];
    else if (file==='psr-battle-host.js') contents = host;
    else {
      try {
        const full = await fs.promises.realpath(path.join(root,file));
        if (full.startsWith(root+path.sep)) contents = await fs.promises.readFile(full);
      } catch (error) {
        if (!['ENOENT','ENOTDIR','EISDIR'].includes(error.code)) throw error;
      }
    }
    if (contents===undefined) { res.writeHead(404).end(); return; }
    res.writeHead(200,{'content-type':mime[path.extname(file)],'x-content-type-options':'nosniff','cache-control':'no-cache'});
    res.end(contents);
  };
}

module.exports = {createLobbyHandler};
