#!/usr/bin/env python3
"""Assemble QA artifacts only; never install or deploy. Pinned cloud source."""
from pathlib import Path
import sys, shutil, subprocess, json, re
repo=Path(sys.argv[1]).resolve()
cloud=Path(sys.argv[2]).resolve()
client=Path(sys.argv[3]).resolve()
out=Path(sys.argv[4]).resolve()
out.mkdir(parents=True,exist_ok=False)
server=out/'server';server.mkdir()
def patch(p,old,new):
 s=p.read_text()
 if s.count(old)!=1: raise ValueError(str(p)+': '+old)
 p.write_text(s.replace(old,new))
def copy(src,dst):
 if src.is_dir(): shutil.copytree(src,dst)
 else: shutil.copy2(src,dst)
for name in ['staging-runtime.cjs','arena.cjs','arena-store.cjs']:
 copy(repo/'ops/psr'/name,server/name)
for name in ['queue.cjs','elo.cjs']:copy(repo/'src'/name,server/name)
(server/'src').mkdir()
for name in ['development-rules','bestiary','pvp-items','match-rewards']:
 copy(repo/'src'/(name+'.cjs'),server/'src'/(name+'.cjs'))
(server/'tools').mkdir()
for name in ['faction-account-session','faction-network-protocol','faction-pvp-experiment','faction-experiment-combat','faction-tactical-rules']:
 copy(repo/'tools'/(name+'.cjs'),server/'tools'/(name+'.cjs'))
for name in ['vendor','dev']:copy(repo/name,server/name)
(server/'accounts').mkdir()
for name in ['login','mail','api','cloud']:copy(cloud/'server/accounts'/(name+'.cjs'),server/'accounts'/(name+'.cjs'))
patch(server/'accounts/api.cjs',"'https://wiparena.ru'","'https://qa.wiparena.ru'")
# Keep the database guard, pin it to the isolated PSR-only staging role.
patch(server/'accounts/cloud.cjs',"const role='wip_'+game;","if(game!=='psr')throw Error('configuration');\n  const role='wip_psr_stage';")
patch(server/'accounts/mail.cjs',"'Первый среди равных','wiparena.ru'","'Первый среди равных — тестовая арена','qa.wiparena.ru'")
# Extract SQL from pinned source; do NOT execute its production installer.
source=(cloud/'ops/database-v1.sh').read_text()
blocks=source.split("<<'SQL'\n")
if len(blocks)!=3:raise ValueError('unexpected database installer')
auth=blocks[1].split('\nSQL\n',1)[0]
game=blocks[2].split('\nSQL\n',1)[0]
if 'CREATE SCHEMA IF NOT EXISTS identity_v1' not in auth or 'CREATE SCHEMA IF NOT EXISTS cloud_v1' not in game:raise ValueError('schema')
(server/'staging-schema.sql').write_text("""\\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'wip_psr_stage' OR current_user<>'wip_psr_stage' THEN RAISE EXCEPTION 'wrong staging database or role'; END IF; END $$;
"""+auth+'\n'+game+'\n')
# Reuse full pinned client, not a separate demo page.
copy(client,out/'client')
web=out/'client'
accounts=out/'account-build';copy(cloud/'server/accounts',accounts)
patch(accounts/'game-binding.js',"'https://wiparena.ru'","'https://qa.wiparena.ru'")
with (accounts/'arena-invite.js').open('a') as f:f.write("\n;links.append(button('psr-friend-room','Дружеская арена',()=>window.openFriendRoom()));\n")
subprocess.run([sys.executable,str(accounts/'bundle.py'),str(web)],check=True)
# Only the staging arena may use the native network after the offline guard.
patch(web/'psr-isolation.js'," window.fetch=()=>Promise.reject(new Error('Offline original-battle test'));"," const stageArenaFetch=window.fetch.bind(window);\n window.fetch=(url,opts)=>location.origin==='https://qa.wiparena.ru'&&url==='/api/v1/arena'&&opts?.method==='POST'?stageArenaFetch(url,opts):Promise.reject(new Error('Offline original-battle test'));")
patch(web/'index.html',"connect-src https://wiparena.ru/api/v1/;","connect-src https://qa.wiparena.ru/api/v1/;")
subprocess.run(['node',str(repo/'tools/pvp-client-parity.cjs'),str(web)],check=True)
# Build the network page from the actual original HM main and its own stylesheets.
# Keep the native offline game untouched, and never load its local battle engine here.
html=(web/'index.html').read_text()
main=re.findall(r'<main class="game"[^>]*>[\s\S]*?</main>',html)
if len(main)!=1:raise ValueError('original battle main not found')
links=[]
for name in ['style','battle-dock','ui-theme','battle-finish']:
 matches=re.findall(r'<link\b[^>]*href="css/'+name+r'\.css(?:\?[^"]*)?"[^>]*>',html)
 if len(matches)!=1:raise ValueError('original stylesheet '+name)
 # Original PSR startup loads print-only CSS and activates it in PSRLoading.
 # The network page deliberately has no local game loader; use normal active links.
 href=re.search(r'href="([^"]+)"',matches[0]).group(1)
 links.append('<link rel="stylesheet" href="'+href+'"'+(' id="dock-css"' if name=='battle-dock' else '')+'>')
room=(repo/'src/friend-room.js').read_text()
(web/'network-battle.html').write_text('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="connect-src https://qa.wiparena.ru/api/v1/; object-src \'none\'; worker-src \'none\'; form-action \'none\'"><title>Первый среди равных — сетевая арена</title>'+''.join(links)+'</head><body class="mode-map"><template id="psr-native-template">'+main[0]+'</template><script src="js/sound.js" defer></script><script src="psr-network-battle.js" defer></script></body></html>')
(web/'psr-network-battle.js').write_text('window.PSRNetworkOriginalArt=true;window.PSRNativeBattlePage=true;\n'+room+'\nwindow.openFriendRoom();\n')
with (web/'psr-isolation.js').open('a') as f:f.write('\n;window.PSRNetworkOriginalArt=true;window.PSRNativeBattleEntry=true;\n'+room)
for name in ['vow','resonance','wind']:
 for suffix in ['.webp','-art.webp']:
  filename='ability-'+name+suffix
  copy(repo/'public/art/spells'/filename,web/'art/spells'/filename)
copy(repo/'public/tactical-preview.html',web/'tactical-preview.html')
art=web/'arena-art';art.mkdir(exist_ok=True)
for name in ['gems','heroes','spells','items']:copy(repo/'public/art'/name,art/name)
shutil.rmtree(accounts)
copy(repo/'ops/psr/psr-stage.service',server/'psr-stage.service')
copy(repo/'docs/tactical-staging-handoff.md',out/'README.md')
def revision(p):return subprocess.check_output(['git','-C',str(p),'rev-parse','HEAD'],text=True).strip()
(out/'manifest.json').write_text(json.dumps({'scope':'staging-only','origin':'https://qa.wiparena.ru','db':'wip_psr_stage','port':18143,'protocol':2,'source':revision(repo),'cloud':revision(cloud),'clientPin':'fbe62ea279031ec4fb539c57ed3a6e917d7c14ec','hmPin':'f0856afb33fdc06596e7a9174c5725818c4c2168'},indent=2)+'\n')
