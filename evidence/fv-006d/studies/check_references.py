"""Run the seven pinned INVARIANT records in a self-contained temporary copy."""
from pathlib import Path
import hashlib,json,subprocess,sys,tempfile
record=next(row for row in json.loads(Path(__file__).with_name("accounts.json").read_bytes())["sources"]
            if row["repository"]=="QSOLKCB/INVARIANT")
with tempfile.TemporaryDirectory() as temp:
    root=Path(temp)
    for name,meta in record["files"].items():
        data=subprocess.check_output(["git","-C",sys.argv[1],"show",record['commit']+":"+name])
        if hashlib.sha256(data).hexdigest()!=meta["sha256"]:
            raise ValueError(name)
        if name.endswith(".py"):
            path=root/name
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(data)
    subprocess.run([sys.executable,"-B","-m","unittest","discover","-s","tests","-p","test_inv*.py","-v"],cwd=temp,check=True)
