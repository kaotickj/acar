"""Original ACAR website educational exercise; no private data or model inference."""
import hashlib
import json
import platform
import re
import sys

FIXTURES = [
    ("exact", "rain falls", "rain falls", (0,0,0)),
    ("case/punctuation", "Rain, falls!", "rain falls", (0,0,0)),
    ("substitution", "rain falls", "snow falls", (1,0,0)),
    ("deletion", "rain falls softly", "rain falls", (0,1,0)),
    ("insertion", "rain falls", "rain now falls", (0,0,1)),
    ("repeat", "go go home", "go home", (0,1,0)),
    ("empty reference", "", "rain", (0,0,1)),
    ("empty candidate", "rain falls", "", (0,2,0)),
    ("both empty", "", "", (0,0,0)),
    ("direction", "[quietly] rain falls", "rain falls", (0,0,0)),
    ("apostrophe", "don't go", "don’t go", (0,0,0)),
    ("tie", "red blue", "blue red", (2,0,0)),
]

def tokens(text):
    text = re.sub(r"\[[^\]]*\]", " ", text.casefold().replace("’", "'"))
    return re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)*", text)

def counts(ref, hyp):
    # Minimum distance; ties prefer diagonal, then deletion, then insertion.
    grid = [[(0,i,j) if i == 0 or j == 0 else None
             for j in range(len(hyp)+1)] for i in range(len(ref)+1)]
    for i, word in enumerate(ref,1):
        for j, other in enumerate(hyp,1):
            s,d,k = grid[i-1][j-1]
            diagonal = (s+int(word != other),d,k)
            s,d,k = grid[i-1][j]
            deletion = (s,d+1,k)
            s,d,k = grid[i][j-1]
            insertion = (s,d,k+1)
            grid[i][j] = min((diagonal,deletion,insertion),key=sum)
    return grid[-1][-1]

def main():
    cases = []
    for name, reference, candidate, expected in FIXTURES:
        ref, hyp = tokens(reference), tokens(candidate)
        actual = counts(ref,hyp)
        n = len(ref)
        wer = sum(actual)/n if n else None
        cases.append(dict(name=name,reference=reference,candidate=candidate,N=n,
                          expected_SDI=expected,actual_SDI=actual,WER=wer,
                          normalized_accuracy=None if wer is None else 1-wer,
                          zero_insertion=actual[2]==0,passed=actual==expected))
    report = dict(exercise="ACAR-SYNTHETIC-METRIC-01",version=1,
                  python=platform.python_version(),
                  fixture_sha256=hashlib.sha256(json.dumps(FIXTURES,ensure_ascii=True).encode()).hexdigest(),
                  normalization="casefold; ASCII alphanumerics/internal apostrophes; remove bracketed directions",
                  tie_priority=["diagonal","deletion","insertion"],
                  limitations=["Synthetic text only","Empty-reference WER undefined","No semantic hallucination judgment"],
                  cases=cases,passed=all(c["passed"] for c in cases))
    print(json.dumps(report,indent=2,allow_nan=False))
    return 0 if report["passed"] else 1

if __name__ == "__main__":
    sys.exit(main())
