#define _DARWIN_C_SOURCE
#define _GNU_SOURCE
#define _POSIX_C_SOURCE 200809L
#include <sys/stat.h>
#include <sys/file.h>
#include <fcntl.h>
#include <unistd.h>
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
/* Fixed read/list and private-state lock helper. No shell, network or project writes.
   Project components use held directory descriptors with no-follow semantics. */
static void deny(void) { exit(10); }
static int component(int parent, const char *name, int directory) {
 if(!name[0]||!strcmp(name,".")||!strcmp(name,".."))deny();
 int fd=openat(parent,name,O_RDONLY|O_NOFOLLOW|O_NONBLOCK|(directory?O_DIRECTORY:0));
 if(fd<0){if(errno==ENOENT)exit(13);deny();}return fd;
}
static void json(const char *s) {
 putchar('"');for(const unsigned char *p=(const unsigned char *)s;*p;p++) {
  if(*p=='"'||*p=='\\') {putchar('\\');putchar(*p);} else if(*p<32)printf("\\u%04x",*p);else putchar(*p);
 }putchar('"');
}
int main(int argc,char **argv) {
 if(argc==2&&!strcmp(argv[1],"--check"))return 0;
 if(argc==3&&!strcmp(argv[1],"--lock")){
  int lock=open(argv[2],O_RDWR|O_CREAT|O_NOFOLLOW,0600);struct stat st;
  if(lock<0||fstat(lock,&st)<0||!S_ISREG(st.st_mode)||st.st_nlink!=1||st.st_uid!=getuid()||(st.st_mode&0777)!=0600||flock(lock,LOCK_EX|LOCK_NB)<0)exit(20);
  puts("locked");fflush(stdout);char byte;while(read(STDIN_FILENO,&byte,1)>0){}close(lock);return 0;
 }

 if(argc!=6||argv[1][0]!='/')deny();
 int root=open("/",O_RDONLY|O_DIRECTORY);if(root<0)deny();
 char *rootpath=strdup(argv[1]+1);if(!rootpath)deny();char *save=NULL;
 for(char *p=strtok_r(rootpath,"/",&save);p;p=strtok_r(NULL,"/",&save)){int next=component(root,p,1);close(root);root=next;}free(rootpath);
 struct stat info;if(fstat(root,&info)<0||!S_ISDIR(info.st_mode)||(unsigned long long)info.st_dev!=strtoull(argv[2],NULL,10)||(unsigned long long)info.st_ino!=strtoull(argv[3],NULL,10))deny();
 int listing=!strcmp(argv[4],"list");if(!listing&&strcmp(argv[4],"read"))deny();
 char *relative=strdup(argv[5]);if(!relative)deny();
 if(relative[0]=='/'||strstr(relative,"//"))deny();save=NULL;
 char *part=strtok_r(relative,"/",&save);int fd=root;
 while(part){char *next=strtok_r(NULL,"/",&save);int child=component(fd,part,next||listing);close(fd);fd=child;part=next;}free(relative);
 if(fstat(fd,&info)<0)deny();
 if(listing) {
  if(!S_ISDIR(info.st_mode))deny();DIR *dir=fdopendir(fd);if(!dir)deny();
  putchar('[');int count=0;struct dirent *entry;
  while((entry=readdir(dir))){if(!strcmp(entry->d_name,".")||!strcmp(entry->d_name,".."))continue;
   if(++count>2000){closedir(dir);exit(11);}struct stat st;
   if(fstatat(fd,entry->d_name,&st,AT_SYMLINK_NOFOLLOW)<0||S_ISLNK(st.st_mode)||(!S_ISDIR(st.st_mode)&&!S_ISREG(st.st_mode)))continue;
   static int written=0;if(written++)putchar(',');printf("{\"name\":");json(entry->d_name);printf(",\"kind\":\"%s\"}",S_ISDIR(st.st_mode)?"directory":"file");
  }putchar(']');closedir(dir);
 } else {
  if(!S_ISREG(info.st_mode)||info.st_nlink!=1||info.st_size<0||info.st_size>262144)deny();
  char buffer[8192];ssize_t n;size_t size=0;while((n=read(fd,buffer,sizeof buffer))>0){size+=(size_t)n;if(size>262144)exit(11);if(fwrite(buffer,1,(size_t)n,stdout)!=(size_t)n)exit(12);}if(n<0)deny();close(fd);
 }
 return 0;
}
