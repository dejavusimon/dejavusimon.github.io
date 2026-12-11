"""One source for the resume: builds an ATS-friendly PDF, JSON Resume and plain text.
Content copied from Simon's 'Sisheng_Su_Resume_2026_ATS' Google Doc (Nov 2026)."""
import json, sys
from reportlab.lib.pagesizes import LETTER
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem, KeepTogether
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor
from xml.sax.saxutils import escape as X

R = {
 "name": "Sisheng (Simon) Su",
 "headline": "Product Designer | End-to-End Industrial Designer",
 "location": "Toronto, ON",
 "phone": "(647) 966-8246",
 "email": "dejavus.work@gmail.com",
 "linkedin": "www.linkedin.com/in/dejavusimon",
 "website": "dejavusimon.github.io",
 "summary": "Product designer with 8 years of end-to-end ownership, moving from physical products into digital and AI-driven work that connects the two. At VISO, shipped 500+ lighting and FF&E (furniture, fixtures and equipment) products and led a 12-person design team across four global offices. Currently completing a Master of Digital Media at Toronto Metropolitan University, focused on human–product interaction, smart technology and connected hardware. Designs, builds and deploys working tools with AI-assisted development workflows.",
 "work": [
  {"company": "VISO Inc.", "location": "Toronto, ON", "roles": [
     ("Industrial Design Lead", "Dec 2024", "Dec 2025"),
     ("Senior Industrial Designer & Project Coordinator", "Mar 2024", "Dec 2024"),
     ("Industrial Designer & Project Coordinator", "Jun 2020", "Mar 2024")],
   "highlights": [
     "Shipped 500+ lighting and FF&E products over 5.5 years, owning each from requirements definition and concept through design documentation and offshore production release.",
     "Promoted twice in five years, from Industrial Designer to Design Lead, taking on team management and process ownership alongside individual design work.",
     "Led a 12-person design team across four global offices, allocating scope and prioritizing concurrent large-scale projects against client deadlines.",
     "Standardized design documentation and review workflows across all four offices, holding an average two-week cycle from client kickoff to design drawing submission while reducing revision loops and new-designer ramp time.",
     "Co-led technical communication with offshore manufacturers, resolving manufacturability constraints to preserve design intent through tooling and production.",
     "Translated client requirements into buildable bespoke lighting for flagship architectural properties, partnering with firms including Gensler, Rockwell Group, AvroKO and Studio Munge, and brands including Red Sea Global, Tim Hortons and SickKids."]},
  {"company": "Anony Inc.", "location": "Toronto, ON", "roles": [
     ("Junior Product Designer", "Jun 2018", "Apr 2020"),
     ("Industrial Design Intern", "Dec 2017", "Jun 2018")],
   "highlights": [
     "Led design of custom lighting and tableware collections for both B2B and B2C markets, from concept through production-ready documentation.",
     "Designed exclusive collections for national retailers including EQ3, working directly with Canadian home furnishing brands on exclusive product lines.",
     "Produced marketing assets and 3D visualizations supporting product launches and brand exposure.",
     "Exhibited award-winning products at DesignTO and the Interior Design Show (IDS)."]}],
 "education": [
  ("Master of Digital Media (MDM)", "Toronto Metropolitan University", "Toronto, ON", "Expected April 2027"),
  ("Bachelor of Design (BDes), Industrial Design", "OCAD University", "Toronto, ON", "2015 – 2019")],
 "awards": [
  ("Design Thinking Award, ACIDO Rocket", "2019", "Awarded to Motus for excellence in design methodology and process innovation."),
  ("Winner, \"Connect: ONTrack\" Competition, Design Exchange", "2018", "Awarded to \"Your Way Home\" for integrated hardware and software design.")],
 "skills": [
  ("Design", "End-to-end product design, requirements definition, UI/interaction design, prototyping, design systems and process standardization, design documentation, cross-functional coordination, stakeholder and vendor management, scope and timeline planning, speculative design"),
  ("AI & Development", "AI-assisted development (Claude, Claude Code, Gemini, ChatGPT), Google Apps Script, HTML/CSS/JavaScript, Python, GitHub Pages"),
  ("Tools", "Adobe Creative Suite, Affinity, Blender, KeyShot, SolidWorks and Solid Edge (10+ years), AutoCAD, Figma, Microsoft and Google Workspace"),
  ("Technical", "Arduino, MQTT, Node-RED, Unreal Engine 5 (working knowledge), additive manufacturing (FDM/SLA), sketching and marker rendering, soldering, basic woodworking"),
  ("Languages", "English (fluent), Mandarin (native)")],
}

def contact(with_phone):
    parts=[R["location"]]+([R["phone"]] if with_phone else [])+[R["email"], R["linkedin"], R["website"]]
    return "  |  ".join(parts)

def pdf(path, with_phone):
    ink=HexColor("#111111"); grey=HexColor("#555555")
    S=lambda n,**k: ParagraphStyle(n, fontName=k.pop("f","Helvetica"), fontSize=k.pop("s",9.1), leading=k.pop("l",11.4), textColor=k.pop("c",ink), **k)
    name=S("n",f="Helvetica-Bold",s=16,l=18); sub=S("sub",s=9.6,l=13,c=grey)
    h=S("h",f="Helvetica-Bold",s=10.5,l=13,spaceBefore=8,spaceAfter=3)
    co=S("co",f="Helvetica-Bold",s=10,l=13,spaceBefore=4); role=S("r",f="Helvetica-Oblique",s=9.1,l=11.3,c=grey)
    body=S("b"); bul=S("bl",leftIndent=0)
    doc=SimpleDocTemplate(path,pagesize=LETTER,leftMargin=.6*inch,rightMargin=.6*inch,topMargin=.45*inch,bottomMargin=.4*inch,
        title="Sisheng (Simon) Su – Resume", author="Sisheng (Simon) Su",
        subject="Product Designer and Industrial Designer, Toronto",
        keywords="product designer, industrial designer, design lead, UX, interaction design, lighting design, FF&E, connected hardware, Toronto")
    f=[Paragraph(X(R["name"]),name), Paragraph(X(R["headline"]),sub), Paragraph(X(contact(with_phone)),sub),
       Paragraph("SUMMARY",h), Paragraph(X(R["summary"]),body), Paragraph("EXPERIENCE",h)]
    for w in R["work"]:
        blk=[Paragraph(X(f'{w["company"]} — {w["location"]}'),co)]
        for t,a,b in w["roles"]: blk.append(Paragraph(X(f"{t}  |  {a} – {b}"),role))
        f.append(KeepTogether(blk))
        f.append(ListFlowable([ListItem(Paragraph(X(x),bul),leftIndent=12) for x in w["highlights"]],bulletType="bullet",start="•",leftIndent=12,bulletFontSize=8))
    f.append(Paragraph("EDUCATION",h))
    for d,s,l,y in R["education"]: f.append(Paragraph(X(f"{d} — {s}, {l}. {y}."),body))
    f.append(Paragraph("AWARDS",h))
    f.append(ListFlowable([ListItem(Paragraph(X(f"{a}, {y} — {d}"),bul),leftIndent=12) for a,y,d in R["awards"]],bulletType="bullet",start="•",leftIndent=12,bulletFontSize=8))
    f.append(Paragraph("SKILLS",h))
    for k,v in R["skills"]: f.append(Paragraph(f"<b>{X(k)}:</b> {X(v)}",body))
    doc.build(f)

def mon(s):
    m={"Jan":"01","Feb":"02","Mar":"03","Apr":"04","May":"05","Jun":"06","Jul":"07","Aug":"08","Sep":"09","Oct":"10","Nov":"11","Dec":"12"}
    a,b=s.split(); return f"{b}-{m[a]}"

def json_resume(with_phone):
    b={"name":R["name"],"label":R["headline"],"email":R["email"],"url":"https://"+R["website"],"summary":R["summary"],
       "location":{"city":"Toronto","region":"ON","countryCode":"CA"},
       "profiles":[{"network":"LinkedIn","url":"https://"+R["linkedin"]},{"network":"Instagram","url":"https://www.instagram.com/dejavusimon"}]}
    if with_phone: b["phone"]=R["phone"]
    work=[]
    for w in R["work"]:
        for i,(t,a,e) in enumerate(w["roles"]):
            work.append({"name":w["company"],"location":w["location"],"position":t,"startDate":mon(a),"endDate":mon(e),**({"highlights":w["highlights"]} if i==0 else {})})
    return {"$schema":"https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json","basics":b,"work":work,
      "education":[{"institution":s,"area":d,"location":l,"endDate":y} for d,s,l,y in R["education"]],
      "awards":[{"title":a,"date":y,"summary":d} for a,y,d in R["awards"]],
      "skills":[{"name":k,"keywords":[x.strip() for x in v.split(",")]} for k,v in R["skills"]],
      "languages":[{"language":"English","fluency":"Fluent"},{"language":"Mandarin","fluency":"Native"}]}

def text(with_phone):
    o=[R["name"],R["headline"],contact(with_phone),"","SUMMARY",R["summary"],"","EXPERIENCE"]
    for w in R["work"]:
        o.append(f'{w["company"]} — {w["location"]}')
        o+= [f"{t} | {a} – {b}" for t,a,b in w["roles"]] + [f"- {x}" for x in w["highlights"]] + [""]
    o.append("EDUCATION"); o+=[f"{d} — {s}, {l}. {y}." for d,s,l,y in R["education"]]
    o+=["","AWARDS"]+[f"- {a}, {y} — {d}" for a,y,d in R["awards"]]+["","SKILLS"]+[f"{k}: {v}" for k,v in R["skills"]]
    return "\n".join(o)+"\n"

if __name__=="__main__":
    out=sys.argv[1]; ph="--phone" in sys.argv
    pdf(f"{out}/Sisheng-Su-Resume.pdf", ph)
    json.dump(json_resume(ph),open(f"{out}/resume.json","w"),ensure_ascii=False,indent=2)
    open(f"{out}/resume.txt","w").write(text(ph))
