import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const port=Number(process.env.PORT||4173);
const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file='dist'+path+(path.endsWith('/')?'index.html':'');
  if(!/^dist\/[a-zA-Z0-9_.\/-]+$/.test(file)||file.includes('..')||!Object.hasOwn(types,extname(file)))return res.writeHead(404).end();
  try {const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]+'; charset=utf-8'}).end(data);}
  catch(e){res.writeHead(e.code==='ENOENT'?404:500).end();}
}).listen(port,'127.0.0.1',()=>console.log(`http://127.0.0.1:${port}/`));
