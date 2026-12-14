"""Independent rational reference study for rigid frames. No runtime imports.
The exact path R(t) below has derivative dR(t)/dt known analytically.
Its angular speed is variable. Tests are instantaneous or translated sweeps.
"""
from fractions import Fraction as F
import itertools,json
def rot(u):
    return ((1-u*u)/(1+u*u),2*u/(1+u*u))
def transform(c,s,r):
    x,y,z=r
    return [c*x-s*y,s*x+c*y,z]
def add(a,b):return [x+y for x,y in zip(a,b,strict=True)]
def sub(a,b):return [x-y for x,y in zip(a,b,strict=True)]
def mul(k,a):return [k*x for x in a]
def cross(a,b):
    x,y,z=a
    u,v,w=b
    return [y*w-z*v,z*u-x*w,x*v-y*u]
def dot(a,b):return sum(x*y for x,y in zip(a,b,strict=True))
def velocity(t,r,v,dc):
    # Derivative of [(1-t²)x(t)-2t y(t), 2t x(t)+(1-t²)y(t)]/(1+t²).
    a,b,d=1-t*t,2*t,1+t*t
    x,y,z=r
    u,w,h=v
    return add(dc, [((-2*t*x+a*u-2*y-b*w)*d-2*t*(a*x-b*y))/(d*d),
                    ((2*x+b*u-2*t*y+a*w)*d-2*t*(b*x+a*y))/(d*d),h])
origin=[31,23500,-30100]
drift=[13,-7,21]
stats=dict(samples=0,omissionDivergences=0,relativeMismatches=0,planeCrossings=0,strictlyInside=0,exactRim=0,outside=0)
example=None
for i,r,v in itertools.product(range(-4,5),itertools.product([-50,0,50],repeat=3),itertools.product([-15,0,15],repeat=3)):
    t=F(i,4)
    c,s=rot(t)
    assert c*c+s*s==1
    point=add(origin,mul(t,drift))
    axis=[0,0,F(2)/(1+t*t)]
    off=transform(c,s,r)
    p=add(point,off)
    vel=velocity(t,r,v,drift)
    truncated=add(drift,transform(c,s,v))
    assert vel==add(truncated,cross(axis,off))
    assert transform(c,-s,sub(p,point))==list(r)
    if truncated!=vel:
        stats['omissionDivergences']+=1
        if i==0 and r==(50,0,0) and v==(0,0,0):
            example=dict(offset=r,localVelocity=v,originVelocity=drift,omega=axis,actual=vel,omittingRotation=truncated)
    assert transform(c,-s,sub(sub(vel,drift),cross(axis,sub(p,point))))==list(v)
    stats['samples']+=1
    # Separate, fixed orientation. Compare a local crossing with the world
    # plane against the moving centre at the intersection time.
    def tilt(a):
        x,y,z=transform(c,s,a)
        return [x,F(3,5)*y-F(4,5)*z,F(4,5)*y+F(3,5)*z]
    normal=tilt([0,0,1])
    a=[r[0],r[1],-3]
    b=[r[0]+v[0],r[1]+v[1],7]
    start=add(point,tilt(a))
    end=add(add(point,drift),tilt(b))
    d0=dot(sub(start,point),normal)
    d1=dot(sub(end,add(point,drift)),normal)
    u=d0/(d0-d1)
    assert u==F(3,10)
    q=sub(add(start,mul(u,sub(end,start))),add(point,mul(u,drift)))
    assert dot(q,q)==(r[0]+F(3,10)*v[0])**2+(r[1]+F(3,10)*v[1])**2
    stats['planeCrossings']+=1
    stats['strictlyInside' if dot(q,q)<2500 else 'exactRim' if dot(q,q)==2500 else 'outside']+=1
print(json.dumps(dict(scope="Mathematical checks only. Exact instantaneous angular motion around one axis and a separate fixed-orientation translating plane. No game physics or rotating collision claim.",counts=stats,missingTerm=example),default=str,indent=2))
