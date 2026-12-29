import {execFileSync} from 'node:child_process';
export function githubAuthor(){
  const login=execFileSync('gh',['api','user','--jq','.login'],{encoding:'utf8',timeout:20000}).trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(login))throw Error('未获取 GitHub 登录名，请 gh auth login');
  return login;
}
