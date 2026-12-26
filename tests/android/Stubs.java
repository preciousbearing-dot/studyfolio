package app.studyfolio.notebook; class StudyFolioWorkService { static final String READY="ready"; static java.util.List<String> log=new java.util.ArrayList<>(); static void put(android.content.Context c,String id,String t,String x,int s){log.add("put "+x+" "+s);} static void drop(String id){log.add("drop");} }
class StudyFolioReminder { static boolean show(android.content.Context c,String ch,int id,String t,String x,String go){StudyFolioWorkService.log.add("told "+t);return true;} }
class StudyFolioWorkPlugin { static volatile boolean front=false; }
