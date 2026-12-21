"""《这把不贪》 120 BPM / 36 bars. Run after node promo/cues.cjs."""
import numpy as np
from pathlib import Path
import wave
R=48000
D=Path("tmp/trailer")
rng=np.random.default_rng(1357)
music=np.zeros((72*R,2))
fx=np.zeros_like(music)
def put(track,at,sig,gain,pan=0):
    i=round(at*R)
    n=min(len(track)-i,len(sig))
    if n<=0:return
    x=sig[:n]
    if x.ndim==1:x=x[:,None]
    track[i:i+n]+=x*gain*np.sqrt([1-pan,1+pan])
def time(length):return np.arange(int(R*length))/R
def noise(t,w=1):
    x=rng.normal(size=len(t))
    return np.convolve(x,np.ones(w)/np.sqrt(w),'same') if w>1 else x
def hz(k):return 440*2**((k-69)/12)
pi=2*np.pi
def note(at,key,length,gain,style='keys',pan=0):
    t=time(length+.03);p=pi*hz(key)*t
    if style=='bass':
        p=p+.28*(1-np.exp(-55*t))
        x=np.tanh(1.3*np.sin(p)+.48*np.sin(2*p)+.27*np.sin(3*p+.4)*np.exp(-8*t)+.12*np.sin(5*p)*np.exp(-20*t))
        env=np.exp(-2*t)
    elif style=='brass':
        p=p+np.sin(pi*5.6*t)*.055-.9*(1-np.exp(-80*t))
        x=np.tanh(1.28*np.sin(p)+.42*np.sin(2*p)+.27*np.sin(3*p)+.16*np.sin(4*p)+.18*np.sin(p*1.006))
        env=(1-np.exp(-110*t))*np.exp(-3*t)
    elif style=='vibe':
        x=np.sin(p)+.19*np.sin(3.996*p)*np.exp(-9*t)+.24*np.sin(2.002*p)+.15*np.sin(p*.997)+.06*np.sin(5*p)*np.exp(-15*t)
        env=np.exp(-4.9*t)
    elif style=='guitar':
        x=sum(np.sin(p*j*(1+.000025*j*j)+.4*j)*np.exp(-j*4*t)*w for j,w in enumerate([0,.8,.42,.35,.09,.12,.09,.06]))
        x+=.11*noise(t,4)*np.exp(-190*t)
        env=np.exp(-2.1*t)
    else:
        x=np.sin(p+.65*np.sin(2*p)*np.exp(-7*t))+.32*np.sin(p*1.004)+.09*np.sin(6*p)*np.exp(-15*t)
        env=np.exp(-3.2*t)
    y=x*env*np.clip(t*450,0,1)*np.clip((length+.03-t)/.035,0,1)
    put(music,at,y,gain,pan)
    if style in ['vibe','brass','guitar']:
        put(music,at+.113,y,.11*gain,-pan-.2)
        put(music,at+.365,y,.08*gain,-pan+.2)
def drums(at,kind,gain=1,pan=0):
    if kind=='kick':
        t=time(.39);x=.55*np.tanh(1.6*np.sin(pi*(51*t+2.25*(1-np.exp(-55*t)))))*np.exp(-12*t)+.09*noise(t,3)*np.exp(-220*t)
    if kind=='clap':
        t=time(.235);n=noise(t,6)-.45*noise(t,21)
        x=.095*n*np.exp(-23*t)
        for off in (0,.008,.018):x+=.137*n*np.exp(-220*abs(t-off))
        x+=.16*np.sin(pi*(181*t+.43*(1-np.exp(-70*t))))*np.exp(-32*t)
    if kind in ['hat','open','crash']:
        t=time(dict(hat=.08,open=.28,crash=1.2)[kind])
        n=noise(t);x=(n-np.roll(n,1))*.047*np.exp(-dict(hat=72,open=21,crash=4)[kind]*t)
    if kind=='tom':
        t=time(.31);x=.38*np.sin(pi*(127*t+.85*(1-np.exp(-28*t))))*np.exp(-15*t)
    put(music,at,x*np.clip(t*1400,0,1),gain,pan)
# F6, Dm7, Gm9, C9, Bb6, A7, Am7, Eb9
ch=[(29,[57,60,62,65]),(38,[53,57,60,65]),(31,[58,62,65,69]),(36,[58,62,64,67]),
    (34,[53,55,58,62]),(33,[55,57,61,64]),(33,[55,60,64,67]),(39,[55,58,61,65])]
prog=[0,3,0,1,2,3,0,3,0,6,4,3,1,5,4,3,2,3,0,5,1,3,4,3,0,1,2,3,4,3,0,1,2,3,0,0]
phrases=[
[72,0,0,69,72,74,0,72],[69,0,65,0,0,0,64,65],[67,0,70,0,69,0,67,65],[64,0,0,60,62,0,64,0],
[65,0,69,72,0,0,74,0],[76,0,72,0,69,0,0,0],[70,0,74,0,0,72,69,0],[67,0,0,0,64,0,0,0],
[69,0,72,0,74,0,77,76],[73,0,69,0,0,67,0,64],[65,0,0,62,65,67,0,69],[70,0,0,69,67,0,64,0],
[70,0,69,0,67,0,62,0],[64,0,67,0,70,0,0,0],[72,0,69,65,0,0,67,69],[73,0,76,0,0,76,73,0]]
mel=[0,None,0,1,2,3,4,7,0,5,6,None,8,None,10,11,12,13,14,15,8,7,10,None,0,1,2,3,6,7,0,1,12,13,14,None]
for j,c in enumerate(prog):
    a=j*2;root,keys=ch[c]
    if j==1:continue
    if j==35:
        for k in (41,57,60,65,69,72,77):note(a+(k-41)*.002,k,1.72,.092,'keys')
        drums(a,'kick',.65);drums(a,'crash',.55)
        break
    drop=j in (11,13,23)
    if j in [2,8,14,18,24,27,30,32]:drums(a,'crash',1.22)
    for b in range(8):
        t=a+b*.25+(b%2)*.016
        if drop and b>3:break
        if b in ([0,3,5] if j%4==1 else [0,4,7] if j%4==3 else [0,4]):
            drums(t,'kick',.94 if b%4==0 else .62)
        if b in [2,6]:drums(t,'clap',.88,.05)
        drums(t,'open' if b==7 and j%2 else 'hat',.85 if b%2 else .41,-.25 if b%2 else .2)
        if j>=18 and b in (1,5):drums(t+.116,'hat',.37,.33)
        if b in [0,3,4,6]:
            k={0:root,3:root+12,4:root+7,6:root if j%2==0 else ch[prog[j+1]][0]-1}[b]
            note(t,k,.48 if b in (0,4) else .16,.232 if b%4==0 else .151,'bass')
        if b in ([1,3,5,7] if j%2==0 else [1,4,5]):
            for q,k in enumerate(keys):
                note(t+.008*q,k,.15 if b!=5 else .33,.064,'guitar',-.34)
        if b in [0,5]:
            for q,k in enumerate(keys):note(t+q*.004,k,.63 if b==0 else .34,.044,'keys',.35)
        if mel[j] is not None:
            k=phrases[mel[j]][b]
            if k:
                lead='brass' if j in (2,3,10,14,15,20,24,25,28,29) else 'vibe'
                note(t,k,.35 if b%2==0 else .17,.128,lead,.075)
                if j in (2,3,24,25,30,31):note(t+.007,k-12,.24,.056,'vibe',-.19)
    if j in [5,9,15,19,25,29,33]:
        for k in range(4):drums(a+1.5+k*.125,'clap' if k<2 else 'tom',.41+k*.095,k*.21-.34)
# Short silences before punchlines and edit points
def duck(a,b,r=.28,edge=.13):
    i,j=int(a*R),int(b*R);n=int(edge*R)
    music[i-n:i]*=np.linspace(1,r,n)[:,None];music[i:j]*=r;music[j:j+n]*=np.linspace(r,1,n)[:,None]
for a,b in [(1.76,2.12),(25.85,26.23),(33.55,34.16),(45.65,46.47),(53.55,54.05)]:duck(a,b,.12)
def cue(t,name,gain=.9):
    y=np.fromfile(D/(name+'.pcm'),dtype='<i2').reshape(-1,2)/18000.
    put(fx,t,y,gain)
def sweep(at,length=.32,down=False):
    t=time(length);x=np.sin(np.pi*t/length)**2
    n=noise(t,14)*.055+noise(t,3)*.017
    y=.072*np.sin(pi*(135*t+800*t*t/length))
    sig=x*(n+y)
    put(fx,at,sig[::-1] if down else sig,1)
for t in [3.70,5.72,11.68,15.68,19.74,23.7,27.73,31.7,37.71,41.77,45.7,51.7,55.72,59.73,61.78,63.69,67.8]:
    sweep(t,.30,int(t)%3==0)
for at,name,vol in [(0,'draw',1.3),(.72,'draw',1.3),(1,'wheelThree',1.05),(1.6,'meeting',.88),(2,'boom',.76),
    (4,'start',1.1),(5.65,'shuffle',.68),(7.22,'wheelOne',1.2),(8.72,'wheelTwo',1.2),(10.22,'wheelThree',1.2),
    (12,'turn',1),(13,'pick',.92),(15.48,'draw',1.4),(16.5,'draw',1.15),(17,'plus',1.2),(18,'bond',1.2),
    (20.5,'stop',1.45),(22.5,'choose',.8),(24.38,'draw',1.2),(25,'minus',1.2),(26,'boom',1),
    (28,'draw',1.15),(28.48,'draw',1.25),(29.5,'plus',1.3),(32,'chance',1.3),(33.22,'draw',1.22),
    (33.7,'meeting',.69),(34,'saved',1.2),(34.75,'drop',1.2),(36,'plus',1.1),(38,'triple',1.05),
    (39,'draw',1.3),(39.5,'draw',1.3),(40,'draw',1.3),(42,'draw',1.3),(42.5,'draw',1.3),
    (44,'choose',1),(46,'draw',1.5),(46.5,'pick',.84),(47.5,'bond',1.05),(49,'seven',1.03),
    (50.5,'plus',1.3),(52,'turn',1),(53.3,'draw',1.3),(54,'double',1.15),(55.4,'stop',1.4),
    (56,'round',1.1),(57.5,'win',1.03),(60,'start',.85),(61.50,'pick',1.2),(62.12,'give',1.2),
    (63.5,'pick',1.1),(64,'start',1.23),(65,'plus',1.05),(68,'stop',.74)]:
    cue(at,name,vol)
for t in [6,7.5,9]:
    for k in range(13):cue(t+.07*k+.0025*k*k,'wheelTick',.84)
with wave.open('assets/slam.wav','rb') as w:
    data=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768.
    voice=np.interp(np.arange(0,len(data),w.getframerate()/R),np.arange(len(data)),data)
put(fx,1.88,voice,.84/np.max(abs(voice)))
for start in [2,26]:
    t=time(.8)
    put(fx,start,np.sin(pi*(38*t+3*(1-np.exp(-30*t))))*np.exp(-6*t),.55)
def write(path,x):
    with wave.open(str(path),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(R)
        w.writeframes((np.clip(x,-.999,.999)*32767).astype('<i2').tobytes())
# Soft limiter. Leave headroom for AAC, with independent stems for later editing.
D.mkdir(exist_ok=True,parents=True)
write(D/'music.wav',.92*np.tanh(music))
write(D/'effects.wav',.92*np.tanh(fx))
mix=.9*np.tanh(music*.91+fx*1.26)
write(D/'mix.wav',mix)
print('72 s, stereo peak %.1f dBFS, RMS %.1f dBFS'%(20*np.log10(abs(mix).max()),10*np.log10(np.mean(mix**2))))
