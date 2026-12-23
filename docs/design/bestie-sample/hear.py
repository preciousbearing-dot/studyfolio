import sys,json,subprocess
import numpy as np
pcm=lambda f:np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ar','16000','-ac','1','-f','s16le','-'],capture_output=True).stdout,np.int16).astype(np.float32)/32768
from faster_whisper import WhisperModel
m=WhisperModel('base.en',compute_type='int8',cpu_threads=3)
for f in sys.argv[1:]:
    seg,_=m.transcribe(pcm(f+'.wav'),word_timestamps=True,condition_on_previous_text=False); W=[(round(w.start,2),round(w.end,2),w.word.strip()) for s in seg for w in s.words]
    json.dump(W,open(f+'.words.json','w')); print('##',f,len(W)); print(' '.join(w[2] for w in W))
