"""The journal submission (Nature Human Behaviour), set as files: `python3 research/paper/nhb.py`, after build.py.

build.py fills nhb.template.md, nhb-si.template.md and nhb-cover.template.md from the analysis code's output.
This sets the results as the files the journal takes, in nhb/:

- manuscript.pdf: line-numbered, with the figures and tables after the references, each legend on its
  figure's page (the upload);
- manuscript.docx: the same text in Word, for editing (the journal's system numbers Word lines itself);
- supplementary.pdf, cover-letter.docx and cover-letter.pdf.

The figures are drawn for readers new to the field by nhb_figures.py, into nhb/figures/. Needs pandoc and
tectonic. `--figures` redraws only the figures.
"""
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "nhb"
sys.path.insert(0, str(HERE))


def raw_breaks(text: str) -> str:
    """`<!-- pagebreak -->` as a page break in both LaTeX and Word."""
    block = "\n```{=latex}\n\\clearpage\n```\n\n```{=openxml}\n<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>\n```\n"
    return text.replace("<!-- pagebreak -->", block)


# The task table (facts.py) gives its columns equal widths; the task names need room.
TASK_RULE = ("| Task | ρ | Crowd | Headline twin (r) | Retest (r) | Echo, one look | Ceiling |\n|---|---|---|---|---|---|---|",
             "| Task | ρ | Crowd | Headline twin (r) | Retest (r) | Echo, one look | Ceiling |\n"
             "|:------------------------|-----:|------:|---------------:|-------------:|---------:|-------:|")


LATEX_HEAD = r"""
\usepackage{xurl}
\usepackage{lineno}
\usepackage{float}
\usepackage{caption}
\captionsetup{labelformat=empty}
\setlength{\emergencystretch}{3em}
\renewcommand{\arraystretch}{1.15}
"""


def latex_args(numbered: bool, letter: bool = False) -> list[str]:
    """The manuscript is line-numbered with 1.45 spacing and page numbers; a letter is set plainly."""
    head = OUT / ("head-numbered.tex" if numbered else "head.tex")
    head.write_text(LATEX_HEAD + ("\\linenumbers\n" if numbered else ""))
    return [
        "--pdf-engine=tectonic", f"--include-in-header={head}",
        # STIX Two Text ships here as a variable font, whose bold XeTeX cannot reach; Times New Roman has real faces.
        "-V", "mainfont=Times New Roman", "-V", "mathfont=STIX Two Math", "-V", "fontsize=11pt",
        "-V", "papersize=a4", "-V", "geometry:margin=2.4cm", "-V", f"linestretch={1.15 if letter else 1.45}",
        "-V", "colorlinks=true", "-V", "linkcolor=black", "-V", "urlcolor=black",
        "-V", f"pagestyle={'empty' if letter else 'plain'}",
    ]


def reference_docx() -> Path:
    """pandoc's reference document with Times New Roman 12 pt, 1.5 spacing and page numbers in the footer."""
    ref = OUT / "reference.docx"
    tmp = OUT / "reference-default.docx"
    subprocess.run(["pandoc", "-o", str(tmp), "--print-default-data-file", "reference.docx"], check=True)
    footer = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
              '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r>'
              '<w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>')
    with zipfile.ZipFile(tmp) as zin, zipfile.ZipFile(ref, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == "word/styles.xml":
                s = data.decode()
                s = re.sub(r'<w:rFonts [^>]*/>', '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>', s, count=1)
                s = re.sub(r'<w:sz w:val="\d+"\s*/>', '<w:sz w:val="24"/>', s, count=1)
                s = re.sub(r'<w:szCs w:val="\d+"\s*/>', '<w:szCs w:val="24"/>', s, count=1)
                s = s.replace("<w:pPrDefault><w:pPr>", '<w:pPrDefault><w:pPr><w:spacing w:line="360" w:lineRule="auto"/>', 1) if "<w:pPrDefault><w:pPr>" in s else s
                data = s.encode()
            elif item.filename == "word/document.xml":
                s = data.decode()
                if 'xmlns:r=' not in s.split(">", 2)[1]:
                    s = s.replace("<w:document ", '<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ', 1)
                s = s.replace("<w:sectPr>", '<w:sectPr><w:footerReference w:type="default" r:id="rIdNhbFooter"/>', 1)
                s = re.sub(r"<w:sectPr( [^>]*)?>", lambda m: m.group(0) if "footerReference" in s else m.group(0) + '<w:footerReference w:type="default" r:id="rIdNhbFooter"/>', s, count=1)
                data = s.encode()
            elif item.filename == "word/_rels/document.xml.rels":
                data = data.decode().replace(
                    "</Relationships>",
                    '<Relationship Id="rIdNhbFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>',
                ).encode()
            elif item.filename == "[Content_Types].xml":
                data = data.decode().replace(
                    "</Types>",
                    '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>',
                ).encode()
            zout.writestr(item, data)
        zout.writestr("word/footer1.xml", footer)
    tmp.unlink()
    return ref


def pandoc(src: Path, dest: Path, *args: str) -> None:
    # Bare URLs become links, which LaTeX may then break (xurl) instead of running them into the margin.
    subprocess.run(["pandoc", str(src), "-f", "markdown+autolink_bare_uris", "-o", str(dest), f"--resource-path={OUT}", *args], check=True, cwd=OUT)
    print(f"{dest.relative_to(HERE)}: {dest.stat().st_size // 1024} KB")


def words(text: str) -> int:
    text = re.sub(r"\$\$.*?\$\$", " formula ", text, flags=re.S)
    text = re.sub(r"\$[^$]+\$", " x ", text)
    text = "\n".join(line for line in text.splitlines() if not line.lstrip().startswith("|"))
    text = re.sub(r"<!--.*?-->|```.*?```", " ", text, flags=re.S)
    return len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'’.,–−-]*", text))


def count(md: str) -> None:
    """The journal's limits: abstract ≤ 150 words; main text (introduction, results, discussion) ≤ 5,000."""
    abstract = md.split("# Abstract", 1)[1].split("<!-- pagebreak -->", 1)[0]
    main = md.split("<!-- main -->", 1)[1].split("\n# Methods", 1)[0]
    a, m = words(abstract), words(main)
    print(f"abstract: {a} words (limit 150){'  OVER' if a > 150 else ''}")
    print(f"main text: {m} words (limit 5,000){'  OVER' if m > 5000 else ''}")


def main() -> int:
    OUT.mkdir(exist_ok=True)
    import nhb_figures

    nhb_figures.main()
    if "--figures" in sys.argv:
        return 0
    for name in ("nhb", "nhb-si", "nhb-cover"):
        (OUT / f"{name}.md").write_text(raw_breaks((HERE / f"{name}.md").read_text()).replace(*TASK_RULE))
    count((HERE / "nhb.md").read_text())
    pandoc(OUT / "nhb.md", OUT / "manuscript.pdf", *latex_args(numbered=True))
    pandoc(OUT / "nhb.md", OUT / "manuscript.docx", f"--reference-doc={reference_docx()}")
    pandoc(OUT / "nhb-si.md", OUT / "supplementary.pdf", *latex_args(numbered=False))
    pandoc(OUT / "nhb-cover.md", OUT / "cover-letter.pdf", *latex_args(numbered=False, letter=True))
    pandoc(OUT / "nhb-cover.md", OUT / "cover-letter.docx", f"--reference-doc={OUT / 'reference.docx'}")
    for name in ("nhb", "nhb-si", "nhb-cover"):
        (OUT / f"{name}.md").unlink()
    shutil.rmtree(OUT / "_minted", ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
