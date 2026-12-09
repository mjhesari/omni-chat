#define _DARWIN_C_SOURCE
#define _GNU_SOURCE
#define _POSIX_C_SOURCE 200809L
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
/* Narrow single-file commit helper. No shell/network/JSON/config loading.
   stdin: exact preimage bytes, exact postimage bytes, then one explicit C commit byte.
   stdout: ready, applied. Never accepts an executable or arbitrary syscall operation. */
static int parent_fd=-1;
static char temp_name[96];
static void fail(int code) {
 if(parent_fd>=0&&temp_name[0])unlinkat(parent_fd,temp_name,0);
 exit(code);
}
static int directory(int fd,const char *name) {
 if(!*name||!strcmp(name,".")||!strcmp(name,".."))fail(10);
 int next=openat(fd,name,O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_NONBLOCK);
 if(next<0)fail(10);
 return next;
}
static int root_fd(char **argv) {
 int fd=open("/",O_RDONLY|O_DIRECTORY);if(fd<0)fail(10);
 char *copy=strdup(argv[1]+1),*save=NULL;if(!copy)fail(10);
 for(char *p=strtok_r(copy,"/",&save);p;p=strtok_r(NULL,"/",&save)){
  int next=directory(fd,p);close(fd);fd=next;
 }free(copy);
 struct stat s;if(fstat(fd,&s)<0||(unsigned long long)s.st_dev!=strtoull(argv[2],NULL,10)||(unsigned long long)s.st_ino!=strtoull(argv[3],NULL,10))fail(10);
 return fd;
}
static int open_parent(char **argv,const char *relative) {
 int fd=root_fd(argv);char *copy=strdup(relative),*save=NULL;if(!copy)fail(10);
 char *p=strtok_r(copy,"/",&save);
 while(p){char *next=strtok_r(NULL,"/",&save);if(!next)break;int child=directory(fd,p);close(fd);fd=child;p=next;}
 free(copy);return fd;
}
static void read_exact(unsigned char *data,size_t size) {
 size_t done=0;while(done<size){ssize_t n=read(STDIN_FILENO,data+done,size-done);if(n<=0)fail(10);done+=(size_t)n;}
}
static void match_target(const char *name,const unsigned char *expected,long size,struct stat *identity) {
 if(size<0){struct stat s;if(fstatat(parent_fd,name,&s,AT_SYMLINK_NOFOLLOW)==0||errno!=ENOENT)fail(14);return;}
 int fd=openat(parent_fd,name,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);struct stat s;
 if(fd<0||fstat(fd,&s)<0||!S_ISREG(s.st_mode)||s.st_nlink!=1||s.st_uid!=getuid()||s.st_size!=size)fail(14);
 unsigned char bytes[4096];long done=0;
 while(done<size){size_t want=(size_t)(size-done);if(want>sizeof bytes)want=sizeof bytes;ssize_t n=read(fd,bytes,want);if(n<=0||memcmp(bytes,expected+done,(size_t)n))fail(14);done+=n;}
 if(read(fd,bytes,1)!=0)fail(14);
 if(identity->st_ino&&(identity->st_ino!=s.st_ino||identity->st_dev!=s.st_dev||identity->st_mode!=s.st_mode))fail(14);
 *identity=s;close(fd);
}
int main(int argc,char **argv) {
 if(argc==2&&!strcmp(argv[1],"--check"))return 0;
 if(argc!=9||argv[1][0]!='/'||strlen(argv[5])>1000||argv[5][0]=='/'||strstr(argv[5],"//")||strchr(argv[5],'\\'))fail(10);
 int create=!strcmp(argv[4],"create"),modify=!strcmp(argv[4],"modify"),remove=!strcmp(argv[4],"delete");
 if(!create&&!modify&&!remove)fail(10);
 char *end;long before=strtol(argv[6],&end,10);if(*end||before< -1||before>32768)fail(10);
 long after=strtol(argv[7],&end,10);if(*end||after< -1||after>32768)fail(10);
 if((create&&(before!=-1||after<0))||(modify&&(before<0||after<0))||(remove&&(before<0||after!=-1)))fail(10);
 if(strlen(argv[8])!=32||strspn(argv[8],"0123456789abcdef")!=32)fail(10);
 char *relative=strdup(argv[5]);if(!relative)fail(10);
 char *save=NULL;for(char *p=strtok_r(relative,"/",&save);p;p=strtok_r(NULL,"/",&save))if(!strcmp(p,".")||!strcmp(p,".."))fail(10);free(relative);
 const char *name=strrchr(argv[5],'/');name=name?name+1:argv[5];if(!*name||*name=='.')fail(10);
 unsigned char old[32768],post[32768];if(before>0)read_exact(old,(size_t)before);if(after>0)read_exact(post,(size_t)after);
 parent_fd=open_parent(argv,argv[5]);struct stat parent_identity,target={0};if(fstat(parent_fd,&parent_identity)<0)fail(10);
 match_target(name,old,before,&target);
 if(!remove){
  snprintf(temp_name,sizeof temp_name,".omnidesk-change-%s",argv[8]);
  int fd=openat(parent_fd,temp_name,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);if(fd<0)fail(10);
  size_t done=0;while(done<(size_t)after){ssize_t n=write(fd,post+done,(size_t)after-done);if(n<=0)fail(10);done+=(size_t)n;}
  if(fchmod(fd,create?0644:(target.st_mode&0777))<0||fsync(fd)<0)fail(10);
  close(fd);
 }
 puts("ready");fflush(stdout);unsigned char commit;read_exact(&commit,1);if(commit!='C')fail(10);
 int check=open_parent(argv,argv[5]);struct stat current;if(fstat(check,&current)<0||current.st_dev!=parent_identity.st_dev||current.st_ino!=parent_identity.st_ino)fail(14);close(check);
 match_target(name,old,before,&target);
 if(create){if(linkat(parent_fd,temp_name,parent_fd,name,0)<0)fail(14);if(unlinkat(parent_fd,temp_name,0)<0)fail(15);temp_name[0]=0;}
 else if(modify){if(renameat(parent_fd,temp_name,parent_fd,name)<0)fail(15);temp_name[0]=0;}
 else if(unlinkat(parent_fd,name,0)<0)fail(15);
 if(fsync(parent_fd)<0)fail(15);
 close(parent_fd);parent_fd=-1;puts("applied");return 0;
}
