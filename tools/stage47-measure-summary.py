import json,sys,collections
d=json.load(open(sys.argv[1])); V=len(sys.argv)>2
for sn,rows in d.items():
    print("==",sn)
    for terr in ("plain","mountain"):
        for name in ("road","hwy","rail","hsr","maglev"):
            r=[x for x in rows if x["terr"]==terr and x["name"]==name]
            if not r: continue
            n=len(r); mo=sum(x["old"]["bendPerKm"] for x in r)/n; mn=sum(x["now"]["bendPerKm"] for x in r)/n
            so=sum(x["old"]["straightKm"] for x in r)/n; sn_=sum(x["now"]["straightKm"] for x in r)/n
            kr=max(x["now"]["km"]/x["old"]["km"] for x in r); sin=max(x["now"]["sinuosity"] for x in r)
            up=sum(1 for x in r if x["now"]["bendPerKm"]>x["old"]["bendPerKm"]*1.15)
            dn=sum(1 for x in r if x["now"]["bendPerKm"]<x["old"]["bendPerKm"]*0.85)
            print(f"{terr:8}{name:7} n={n} bend {mo:.4f}->{mn:.4f} x{mn/mo:.2f} up>{up} down>{dn} straightRun {so:.0f}->{sn_:.0f} maxKmRatio {kr:.2f} maxSin {sin:.2f}")
            if V:
                for x in r: print("    ",x["from"],x["to"],f'{x["old"]["bendPerKm"]:.4f}->{x["now"]["bendPerKm"]:.4f} km {x["old"]["km"]:.0f}->{x["now"]["km"]:.0f} run {x["old"]["straightKm"]:.0f}->{x["now"]["straightKm"]:.0f}')
