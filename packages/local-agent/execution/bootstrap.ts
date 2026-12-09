// Fixed code runs only inside the pre-inspected isolated container. Never evals project text.
export const BOOTSTRAP = String.raw`
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const send=(v)=>process.stdout.write(JSON.stringify(v)+'\n');
let input='',size=0;
process.stdin.setEncoding('utf8');
process.stdin.on('data',c=>{size+=Buffer.byteLength(c);if(size>2097152)process.exit(90);input+=c.toString('utf8');});
process.stdin.on('end',()=>{try{
 const p=JSON.parse(input),valid=s=>typeof s==='string'&&s.length<=1000&&!/[\\\x00-\x1f\x7f:%]/.test(s)&&!s.startsWith('/')&&s.split('/').every(x=>x&&x!=='.'&&x!=='..');
 const commands={'node-test':['/usr/local/bin/node','--test'],'npm-test':['/usr/local/bin/npm','run','test'],'npm-build':['/usr/local/bin/npm','run','build']};
 if(!Array.isArray(p.files)||p.files.length>128||!Object.hasOwn(commands,p.profile))process.exit(90);
 fs.mkdirSync('/work/project',{recursive:true});
 let sourceBytes=0;
 for(const f of p.files){if(!valid(f.path)||typeof f.content!=='string'||Buffer.byteLength(f.content)>32768)process.exit(90);sourceBytes+=Buffer.byteLength(f.content);if(sourceBytes>1048576)process.exit(90);const name='/work/project/'+f.path;fs.mkdirSync(path.dirname(name),{recursive:true});fs.writeFileSync(name,f.content,{flag:'wx',mode:0o600});}
 const [executable,...args]=commands[p.profile];
 const child=cp.spawn(executable,args,{cwd:'/work/project',shell:false,env:{PATH:'/usr/local/bin:/usr/bin:/bin',TMPDIR:'/tmp',CI:'1',NO_COLOR:'1',NPM_CONFIG_CACHE:'/tmp/npm-cache',NPM_CONFIG_USERCONFIG:'/tmp/npm-userrc',NPM_CONFIG_GLOBALCONFIG:'/tmp/npm-globalrc',NPM_CONFIG_OFFLINE:'true',NPM_CONFIG_UPDATE_NOTIFIER:'false',NPM_CONFIG_AUDIT:'false',NPM_CONFIG_FUND:'false'},stdio:['ignore','pipe','pipe']});
 let used=0,failed=false;
 const output=(stream,c)=>{used+=c.length;if(used>32768){failed=true;send({type:'limit'});child.kill('SIGKILL');return;}send({type:'output',stream,text:c.toString('utf8')});};
 child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
 child.stdout.on('data',c=>output('stdout',c));child.stderr.on('data',c=>output('stderr',c));
 child.on('error',()=>{failed=true;send({type:'error'});});
 child.on('close',code=>{
  const files=[];let entries=0,total=0,omitted=0;
  function walk(dir,depth){if(depth>8)throw Error('depth');for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   if(++entries>1000)throw Error('entries');const name=path.join(dir,entry.name),relative=path.relative('/work/project',name);
   if(!valid(relative)||relative.split('/').some(x=>x.startsWith('.')||['node_modules','dist','build','coverage'].includes(x))){omitted++;continue;}
   const st=fs.lstatSync(name);if(st.isSymbolicLink()){omitted++;continue;}
   if(st.isDirectory()){walk(name,depth+1);continue;}
   if(!st.isFile()||st.nlink!==1||st.size>32768){omitted++;continue;}
   const fd=fs.openSync(name,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK),actual=fs.fstatSync(fd);
   if(!actual.isFile()||actual.nlink!==1||actual.size>32768){fs.closeSync(fd);omitted++;continue;}
   const bytes=Buffer.alloc(32769),n=fs.readSync(fd,bytes,0,32769,0);fs.closeSync(fd);if(n>32768){omitted++;continue;}
   const raw=bytes.subarray(0,n),content=raw.toString('utf8');if(content.includes(String.fromCharCode(0))||!Buffer.from(content).equals(raw)){omitted++;continue;}
   total+=n;if(total>1048576||files.length>=128)throw Error('size');files.push({path:relative,content});
  }}
  try{walk('/work/project',0);send({type:'result',exitCode:Number.isInteger(code)?code:1,files,omitted});}catch{failed=true;send({type:'error'});}
  // Exit doesn't claim semantic test correctness. Script output/artifacts remain untrusted.
  process.exitCode=failed?91:0;
 });
}catch{send({type:'error'});process.exitCode=90;}});
`;
