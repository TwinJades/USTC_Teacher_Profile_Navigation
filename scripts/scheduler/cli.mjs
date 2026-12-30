import {readFileSync} from 'node:fs';
import {scheduler} from './store.mjs';
const [command,key,role]=process.argv.slice(2);
const db=scheduler(process.env.SCHEDULER_DIR);
try{
  let result;
  switch(command){
    case 'enqueue':result=db.enqueue(JSON.parse(readFileSync(key,'utf8')));break;
    case 'status':result=db.status();break;
    case 'resume':result=db.resume();break;
    case 'claim':result=db.claim();break;
    case 'wait':result=await db.wait();break;
    case 'retry':result=db.retry(key);break;
    case 'start':case 'release':case 'block':case 'heartbeat':result=db.change(command,key,role);break;
    default:throw Error('enqueue <file> | status | claim | wait | start/release <token> <role> | heartbeat/block <token> | retry <job>');
  }
  console.log(JSON.stringify(result));
}finally{db.close();}
