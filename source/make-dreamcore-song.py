# "Nobody Home": an original tune for dreamcore. Everything is made from notes and noise, no samples.
# To make it again: python3 make-dreamcore-song.py song.wav, then ffmpeg -i song.wav -c:a libmp3lame -b:a 80k ../sounds/dreamcore1.mp3
import numpy as np, wave, sys
SR=32000; BAR=4.0; N=24; L=int(N*BAR*SR); rng=np.random.default_rng(7)
dry=np.zeros((2,L)); send=np.zeros((2,L)); hz=lambda n:440*2**((n-69)/12)
def put(x,t,pan=0,wet=.5,gain=1):
    i=(int(t*SR)+np.arange(len(x)))%L; l=np.cos((pan+1)*np.pi/4); r=np.sin((pan+1)*np.pi/4)
    for c,g in enumerate((l,r)): np.add.at(dry[c],i,x*g*gain); np.add.at(send[c],i,x*g*gain*wet)
def piano(n,vel,dur=5):
    f=hz(n); m=int(SR*dur); t=np.arange(m)/SR; y=np.zeros(m); B=.0004
    for k in range(1,12):
        fk=k*f*np.sqrt(1+B*k*k)
        if fk>7000: break
        a=np.exp(-.62*(k-1)*(1.25-.45*vel))/k**.35; d=(.55+f/700)*(1+.42*k)
        for det,w in ((-.35,.5),(.4,.5)): y+=w*a*np.sin(2*np.pi*(fk+det*k**.5)*t+rng.uniform(0,6.28))*(.72*np.exp(-d*t)+.28*np.exp(-d*.28*t))
    y*=1-np.exp(-t*(170+260*vel)); th=np.convolve(rng.normal(size=m),np.ones(40)/40,'same')*np.exp(-t*55)*.5; y=(y+th)*vel; e=int(.4*SR); y[-e:]*=np.linspace(1,0,e)**2; return y*.2
def box(n,vel,dur=3.2):
    f=hz(n); t=np.arange(int(SR*dur))/SR; y=sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-d*t) for r,a,d in ((1,1,1.5),(2.76,.32,4),(5.4,.12,9),(8.9,.05,16)) if f*r<12000); y*=1-np.exp(-t*900); e=int(.3*SR); y[-e:]*=np.linspace(1,0,e); return y*vel*.13
def pad(ns,dur,vel):
    m=int(SR*dur); t=np.arange(m)/SR; out=np.zeros((2,m)); env=np.sin(np.pi*np.clip(t/dur,0,1))**.8
    for n in ns:
        for c in (0,1):
            for det in (-7,0,6):
                f=hz(n+det/100+(c-.5)*.05); ph=2*np.pi*f*t+rng.uniform(0,6.28)+.6*np.sin(2*np.pi*(.13+.02*c)*t+n)
                for k,a in ((1,1),(2,.24),(3,.13),(4,.04)): out[c]+=a*np.sin(k*ph)
    return out*env*vel*.012
CH={'F':[41,48,57,60,64],'E':[40,47,55,59,62],'D':[38,45,53,57,64],'C':[36,43,52,55,59],'B':[34,41,50,53,57],'A':[33,45,52,55,60],'Ab':[32,44,51,55,60],'G':[31,43,50,53,60]}
FORM=['F','E','D','C','B','A','Ab','G', 'F','E','D','C','B','Ab','F','G', 'D','A','B','F','Ab','Ab','B','G']
MEL=[[(0,81),(1.5,79),(2,76)],[(0,79),(1.5,74)],[(0,77),(1,76),(2,72)],[(0,76),(2.5,71)],[(0,74),(1,77),(2,81)],[(0,84),(1.5,81),(3,79)],[(0,84),(1,82),(2,79),(3,75)],[(0,74),(2,72)],
 [(0,81),(1.5,79),(2,76),(3.5,77)],[(0,79),(1.5,74),(3,71)],[(0,77),(1,76),(2,72),(3,74)],[(0,76)],[(0,74),(1,77),(2,81),(3,82)],[(0,84),(1.5,79),(2.5,75)],[(0,76),(1.5,72),(3,69)],[(0,72),(2,71)],
 [(1,69)],[(1,72),(3,71)],[(1,74)],[(1,72),(2.5,69)],[(0,75),(2,72)],[(2,67)],[(1,69),(2,72),(3,74)],[(0,74),(2.5,79)]]
for b,(c,mel) in enumerate(zip(FORM,MEL)):
    T=b*BAR; ch=CH[c]; quiet=b>=16
    order=[0,1,2,3,4,3,2,1]
    for i,k in enumerate(order):
        if quiet and i not in (0,3,5): continue
        if i==7 and b%2: continue
        put(piano(ch[k],(.42 if i==0 else .24)*rng.uniform(.85,1.1),4.5),T+i*.5+rng.normal(0,.014)+.02,-.25+.08*k,.45)
    for t,n in mel: put(piano(n,.62*rng.uniform(.85,1.08),5),T+t+rng.normal(0,.018)+.03,.18,.75)
    p=pad([n+12 if n<48 else n for n in ch[1:]],6.4,.9 if quiet else .55); i=(int((T-1)*SR)+np.arange(p.shape[1]))%L
    for q in (0,1): np.add.at(dry[q],i,p[q]*.7); np.add.at(send[q],i,p[q]*.8)
    if 8<=b<16 or quiet and b%2: # a music box in another room, a little out of tune
        for j,t in enumerate((.75,1.75,2.25,3.25) if not quiet else (1.5,2.75)): put(box(ch[2+(j*2+b)%3]+24-.18,.5*rng.uniform(.6,1)),T+t+rng.normal(0,.03),-.55,1.1)
for T,n in ((31,75),(63,79),(79,72),(95,81)): # a note played backwards leads into some bars
    x=piano(n,.55,3.2)[::-1]; put(x,T-2.2,.4,1.2)
# a long, dark echo, wrapped round so the end flows into the beginning
m=int(5.5*SR); t=np.arange(m)/SR; out=np.zeros((2,L))
for c in (0,1):
    h=rng.normal(size=m)*np.exp(-t*1.05)*(1-np.exp(-t*28)); H=np.fft.rfft(h); f=np.fft.rfftfreq(m,1/SR); H*=1/(1+(f/2300)**2)*(f/(f+170)); h=np.fft.irfft(H,m); h/=np.sqrt((h**2).sum()); hh=np.zeros(L); hh[:m]=h
    out[c]=dry[c]*.95+.5*np.fft.irfft(np.fft.rfft(send[c])*np.fft.rfft(hh),L)
# an old tape: slow, wavering, rolled off and hissing. Every wobble fits a whole number of times into the loop
u=np.arange(L)/L; w=lambda k,p:np.sin(2*np.pi*(k*u+p)); shift=(.0021*w(41,.1)+.0012*w(67,.4)+.010*w(9,.7)+.00016*w(560,.2)+.0001*w(811,.6))*SR
pos=(np.arange(L)+shift)%L
for c in (0,1): out[c]=np.interp(pos,np.arange(L+1),np.append(out[c],out[c][0]))
print("dry",np.sqrt((dry**2).mean())*.8,"all",np.sqrt((out**2).mean()))
f=np.fft.rfftfreq(L,1/SR); eq=1/np.sqrt(1+(f/3800)**6)*(f**2/(f**2+48**2))*(1+.35*np.exp(-((f-320)/220)**2))
for c in (0,1): out[c]=np.fft.irfft(np.fft.rfft(out[c])*eq,L)
out/=np.abs(out).max(); out=np.tanh(out*1.7)/1.7
hiss=np.fft.irfft(np.fft.rfft(rng.normal(size=(2,L)))*(f/(f+900))/(1+(f/6500)**4),L); out+=hiss/np.abs(hiss).max()*.012
cr=np.zeros((2,L))
for i in rng.integers(0,L,420): a=rng.exponential(.012); k=(i+np.arange(24))%L; cr[rng.integers(0,2),k]+=a*rng.choice([-1,1])*np.exp(-np.arange(24)/5)
out+=cr; rms=np.sqrt((out**2).mean()); out*=.115/rms; print('rms',np.sqrt((out**2).mean()),'peak',np.abs(out).max(),'secs',L/SR)
print('per 8 s',[round(float(np.sqrt((out[:,int(i*8*SR):int((i+1)*8*SR)]**2).mean())),3) for i in range(12)])
k=int(.1*SR); full=np.concatenate([out[:,-k:],out,out[:,:int(.3*SR)]],1); full=np.clip(full,-.98,.98)
with wave.open(sys.argv[1],'wb') as g: g.setnchannels(2); g.setsampwidth(2); g.setframerate(SR); g.writeframes((full.T*32767).astype('<i2').tobytes())
