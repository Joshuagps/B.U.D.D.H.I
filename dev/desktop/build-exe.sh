#!/bin/sh
# Builds BUDDHI.exe (Node single executable app) and BUDDHI-windows.zip.
set -e
E=/home/claude/exe; APP=$E/app
/home/claude/coder/tools/build.sh desktop $APP >/dev/null
rm -rf $E/assets && mkdir -p $E/assets
cd $APP
find . -type f | sed 's#^\./##' | sort > $E/list.txt
node -e '
const fs=require("fs"),zlib=require("zlib"),path=require("path");
const list=fs.readFileSync(process.argv[1],"utf8").trim().split("\n");
const assets={"files.json":"'$E'/assets/files.json"};
fs.writeFileSync("'$E'/assets/files.json",JSON.stringify(list));
for(const f of list){const out="'$E'/assets/"+f+".gz";fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,zlib.gzipSync(fs.readFileSync(f),{level:9}));assets[f+".gz"]=out;}
fs.writeFileSync("'$E'/sea-config.json",JSON.stringify({main:"'$E'/src/server.js",output:"'$E'/sea-prep.blob",disableExperimentalSEAWarning:true,useCodeCache:false,assets},null,1));
' $E/list.txt
cd $E
node --experimental-sea-config sea-config.json
cp nw/package/bin/node.exe BUDDHI.exe
# remove the Node.js signature (it would no longer match once the app is added)
python3 - <<'PY'
import struct
p='/home/claude/exe/BUDDHI.exe'; d=bytearray(open(p,'rb').read())
pe=struct.unpack_from('<I',d,0x3c)[0]; opt=pe+24; magic=struct.unpack_from('<H',d,opt)[0]
cd=opt+(112 if magic==0x20b else 96)+8*4; off,size=struct.unpack_from('<II',d,cd)
if off and off+size==len(d): d=d[:off]
struct.pack_into('<II',d,cd,0,0)
open(p,'wb').write(d)
PY
npx --yes postject@1.0.0-alpha.6 BUDDHI.exe NODE_SEA_BLOB sea-prep.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2 --overwrite
rm -rf zip && mkdir zip && cp BUDDHI.exe zip/ && cp $APP/licenses.txt zip/
cat > zip/README.txt <<'TXT'
B.U.D.D.H.I. Code for Windows
=============================

Write, run and fix Python, JavaScript, HTML/CSS, Java, C and C++ - with an AI helper.

1. Unzip this folder (right-click > Extract All). Don't run it from inside the zip.
2. Double-click BUDDHI.exe. A small window opens and the app opens in your browser.
   Windows may say it "protected your PC" because the program is new and unsigned:
   click "More info", then "Run anyway".
3. Keep the small window open while you code. Close it to quit.

Your programs run on this computer. The first time you run Python, Java or C/C++,
it takes a few seconds to start that language. Your code is saved in your browser.
When a program asks a question, type the answer in the Output panel and press Enter.
Pictures (Python turtle and draw, Java and JavaScript Draw, C/C++ draw.h) appear in
the Graphics tab. Python packages like numpy, pandas and matplotlib download the first
time a program uses them, so that first time needs the internet.

The AI helper: open Settings and choose an AI. "On this device" is free and private
(needs a recent Chrome or Edge and a good graphics card). Or paste a free API key from
Google Gemini, Groq, OpenRouter or Mistral (or a paid one from OpenAI or Anthropic).
Your key stays on this computer.

To keep your code in an account on every device, use the website:
https://joshuagps.github.io/B.U.D.D.H.I/

licenses.txt lists the open-source projects inside.
TXT
rm -f BUDDHI-windows.zip && (cd zip && zip -q -9 ../BUDDHI-windows.zip BUDDHI.exe README.txt licenses.txt)
ls -la BUDDHI.exe BUDDHI-windows.zip
