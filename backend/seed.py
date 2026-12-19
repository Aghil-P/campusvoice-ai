"""Load demo data for SNDPYSS College: classes, class tutors, students, attendance, fees, rules and the
college handbook.

    python seed.py           # only fills an empty database
    python seed.py --reset   # replaces existing students, classes, teacher accounts (admins are kept),
                             # campaigns and the handbook with fresh demo data

Courses, departments and intakes come from www.sndpysscollege.com. Every person, phone number, mark
and fee below is randomly generated. Phone numbers are deliberately invalid (+91 00000 xxxxx) so no
real person can be called by accident: put real numbers in before testing calls.
"""

import random
import sys
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import delete, select

from app.auth import ensure_admin, hash_password
from app.database import Base, SessionLocal, engine
from app.migrations import upgrade
from app.models import (
    Attendance, AutomationRule, Call, Campaign, ClassGroup, Fee, KnowledgeDocument, Student, Teacher,
)
from app.services import rag

TEACHER_PASSWORD = "teacher123"
TEACHER_HASH = ""  # set in main()
TODAY = date.today()

# programme -> code for roll numbers, department, intake, years, semester fee, subjects by semester
PROGRAMMES = {
    "BCA": ("BCA", "Computer Application", 36, 4, 22000, {
        1: ["Programming in C", "Digital Fundamentals", "Discrete Mathematics", "English: Communicative Skills"],
        3: ["Data Structures using C++", "Database Management Systems", "Operating Systems", "Computer Organisation"],
        5: ["Web Programming using PHP", "Java Programming", "Software Engineering", "Computer Networks"],
    }),
    "BSc AI": ("BAI", "Computer Application", 24, 4, 25000, {
        1: ["Python Programming", "Mathematics for AI", "Introduction to Artificial Intelligence", "English: Communicative Skills"],
        3: ["Machine Learning", "Data Structures and Algorithms", "Probability and Statistics", "Database Systems"],
        5: ["Deep Learning", "Natural Language Processing", "Computer Vision", "Big Data Analytics"],
    }),
    "BCom CA": ("BCC", "Commerce", 60, 4, 15000, {
        1: ["Financial Accounting", "Business Management", "Computer Fundamentals", "English: Communicative Skills"],
        3: ["Corporate Accounting", "Business Statistics", "Office Automation Tools", "Business Regulatory Framework"],
        5: ["Cost Accounting", "Income Tax Law and Practice", "Auditing and Assurance", "Web Designing"],
    }),
    "BCom Cooperation": ("BCO", "Commerce", 60, 4, 14000, {
        1: ["Financial Accounting", "Principles of Cooperation", "Business Management", "English: Communicative Skills"],
        3: ["Cooperative Law", "Corporate Accounting", "Business Statistics", "Banking Theory and Practice"],
        5: ["Cooperative Accounting", "Income Tax Law and Practice", "Auditing and Assurance", "Rural Development"],
    }),
    "BBA": ("BBA", "Management", 60, 4, 18000, {
        1: ["Principles of Management", "Managerial Economics", "Business Communication", "Financial Accounting"],
        3: ["Marketing Management", "Human Resource Management", "Business Statistics", "Corporate Accounting"],
        5: ["Financial Management", "Entrepreneurship Development", "Operations Management", "Business Research Methods"],
    }),
    "BA English": ("BEN", "English", 40, 4, 10000, {
        1: ["Reading Literature in English", "History of the English Language", "Indian Writing in English", "Malayalam (Second Language)"],
        3: ["Literary Criticism", "British Literature: The Romantic Age", "Linguistics and Phonetics", "Women's Writing"],
        5: ["Postcolonial Literatures", "American Literature", "Film Studies", "Literature and Gender"],
    }),
    "BA Sociology": ("BSO", "Sociology", 40, 4, 10000, {
        1: ["Introduction to Sociology", "Social Anthropology", "Indian Society", "English: Communicative Skills"],
        3: ["Sociological Theory", "Rural Sociology", "Methods of Social Research", "Population Studies"],
        5: ["Kerala Society", "Gender and Society", "Urban Sociology", "Social Problems in India"],
    }),
    "BSc Psychology": ("BPS", "Psychology", 24, 4, 18000, {
        1: ["Foundations of Psychology", "Developmental Psychology", "Statistics for Psychology", "English: Communicative Skills"],
        3: ["Social Psychology", "Cognitive Psychology", "Biological Psychology", "Psychology Practicals"],
        5: ["Abnormal Psychology", "Counselling Psychology", "Organisational Psychology", "Psychological Testing"],
    }),
    "MCom Finance": ("MCF", "Commerce", 20, 2, 20000, {
        1: ["Organisational Behaviour", "Quantitative Techniques", "Advanced Corporate Accounting", "Financial Markets"],
        3: ["Security Analysis and Portfolio Management", "Financial Derivatives", "International Finance", "Research Methodology"],
    }),
    "MSc Chemistry": ("MCH", "Chemistry", 12, 2, 28000, {
        1: ["Inorganic Chemistry I", "Organic Chemistry I", "Physical Chemistry I", "Quantum Chemistry"],
        3: ["Spectroscopic Methods", "Organic Synthesis", "Coordination Chemistry", "Electrochemistry"],
    }),
    "MSW": ("MSW", "Social Work", 20, 2, 25000, {
        1: ["History and Philosophy of Social Work", "Social Case Work", "Psychology for Social Work", "Field Work I"],
        3: ["Community Organisation", "Social Work Research", "Medical and Psychiatric Social Work", "Field Work III"],
    }),
}

# Teachers without a class of their own (language and common-course departments)
EXTRA_DEPARTMENTS = ["Malayalam", "Hindi", "Arabic", "Mathematics", "Physical Education", "English"]

MALE = [
    "Arjun", "Abhinav", "Adithyan", "Akhil", "Amal", "Anandu", "Aswin", "Vishnu", "Sreehari", "Gokul", "Rahul",
    "Nikhil", "Sanjay", "Vaishakh", "Harikrishnan", "Abhijith", "Midhun", "Sooraj", "Muhammed", "Mohammed Shafi",
    "Muhammed Rizwan", "Ajmal", "Fahad", "Irfan", "Shahid", "Nihal", "Sinan", "Rinshad", "Afsal", "Jasim",
    "Joel", "Aaron", "Alan", "Basil", "Jithin", "Kevin", "Albin", "Sebin",
]
FEMALE = [
    "Anjana", "Athira", "Aswathy", "Amrutha", "Gopika", "Devika", "Sneha", "Krishnendu", "Arya", "Anagha", "Nandana",
    "Sreelakshmi", "Malavika", "Parvathy", "Anusree", "Haritha", "Fathima", "Fathima Hiba", "Aysha", "Hiba",
    "Najla", "Shahana", "Rifa", "Nafla", "Liya", "Minha", "Sana", "Shifna", "Diya", "Nashwa",
    "Ann Maria", "Aleena", "Anitta", "Sona", "Jeena", "Merin", "Teena",
]
FATHERS = [
    "Suresh", "Rajesh", "Pradeep", "Sunil", "Anil", "Mohanan", "Sasidharan", "Unnikrishnan", "Gopalakrishnan",
    "Ramachandran", "Prakash", "Babu", "Manoj", "Satheesh", "Abdul Rasheed", "Abdul Majeed", "Musthafa",
    "Ashraf", "Basheer", "Hamza", "Abdul Salam", "Kunhimuhammed", "Usman", "Aboobacker", "Joseph", "Thomas",
    "Varghese", "Mathew", "Sebastian", "Biju",
]
INITIALS = list("KPMCTVAS")
TEACHER_FIRST = [
    "Dr. Sreeja", "Dr. Rajeev", "Dr. Bindu", "Dr. Shameer", "Dr. Smitha", "Dr. Anoop", "Dr. Jayasree",
    "Dr. Nisha", "Dr. Sajitha", "Dr. Fousiya", "Dr. Vinod", "Dr. Reshma", "Deepa", "Rajani", "Sajeev",
    "Remya", "Shiju", "Asha", "Jisha", "Praveen", "Nimmy", "Shabna", "Sumesh", "Divya", "Lijo", "Hasna",
    "Arun", "Bincy", "Muhsina", "Ratheesh", "Sindhu", "Jaseela", "Vineeth", "Neethu", "Faisal", "Saritha",
    "Rejith", "Ancy",
]
TEACHER_LAST = ["K. R.", "P. M.", "M. S.", "C. K.", "T. V.", "A. P.", "V. K.", "K. P.", "N. S.", "P. A."]
DESIGNATIONS = ["Assistant Professor"] * 6 + ["Associate Professor"] * 2 + ["Guest Lecturer"]


def fake_phone(n: int) -> str:
    """+91 0000 0nnnnn: not a valid Indian number, so calls fail instead of ringing a stranger."""
    return f"+910000{n:06d}"


def batch_label(semester: int, years: int) -> str:
    start = TODAY.year - (semester - 1) // 2 - (0 if TODAY.month >= 7 else 1)
    return f"{start}-{str(start + years)[-2:]}"


def class_name(programme: str, semester: int) -> str:
    return f"{programme} - Semester {semester}"


def reset(db) -> None:
    db.execute(delete(Call).where(Call.student_id.is_not(None)))
    db.execute(delete(Campaign))
    db.execute(delete(Student))
    db.execute(delete(ClassGroup))
    db.execute(delete(Teacher).where(Teacher.role != "admin"))
    for doc in db.scalars(select(KnowledgeDocument)).all():
        rag.delete_document(doc.id)
        db.delete(doc)
    db.commit()
    print("Removed existing students, classes, teacher accounts, campaigns and documents")


def seed_people(db) -> None:
    phone_no = iter(range(1, 10**6))
    teacher_names = iter(random.sample([f"{f} {l}" for f in TEACHER_FIRST for l in TEACHER_LAST], 80))
    staff_no = iter(range(1, 1000))

    def new_teacher(department: str) -> Teacher:
        t = Teacher(
            name=next(teacher_names), staff_id=f"SNDP-T{next(staff_no):03d}", department=department,
            designation=random.choice(DESIGNATIONS), phone=fake_phone(next(phone_no)),
            role="teacher", password_hash=TEACHER_HASH,
        )
        db.add(t)
        return t

    # Order classes so that SNDP-T001 is the BCA Semester 5 tutor (easy to remember for demos)
    classes = sorted(
        ((p, sem) for p, spec in PROGRAMMES.items() for sem in spec[5]),
        key=lambda ps: (ps != ("BCA", 5), list(PROGRAMMES).index(ps[0]), -ps[1]),
    )
    n_students = 0
    for programme, sem in classes:
        code, department, intake, years, sem_fee, subjects = PROGRAMMES[programme]
        group = ClassGroup(
            name=class_name(programme, sem), programme=programme, department=department, semester=sem,
            batch=batch_label(sem, years), tutor=new_teacher(department),
        )
        db.add(group)
        year = int(group.batch[:4]) % 100
        for i in range(1, min(intake, random.randint(10, 16)) + 1):
            db.add(make_student(group, f"{year}{code}{i:03d}", subjects[sem], sem_fee, next(phone_no)))
            n_students += 1
    for department in EXTRA_DEPARTMENTS:
        new_teacher(department)
    db.commit()
    print(f"Added {len(classes)} classes, {len(classes) + len(EXTRA_DEPARTMENTS)} teachers and {n_students} students")


def make_student(group: ClassGroup, roll_no: str, subjects: list[str], sem_fee: int, phone_seq: int) -> Student:
    female = random.random() < 0.58
    first = random.choice(FEMALE if female else MALE)
    father = random.choice(FATHERS)
    initial = random.choice(INITIALS)
    name = f"{first} {initial}" if random.random() < 0.5 else f"{first} {father.split()[-1]}"
    s = Student(
        roll_no=roll_no, name=name, department=group.department, semester=group.semester, class_group=group,
        email=f"{first.split()[0].lower()}.{roll_no.lower()}@example.com",
        phone=fake_phone(500000 + phone_seq), parent_name=f"{father} {initial}", parent_phone=fake_phone(800000 + phone_seq),
        cgpa=None if group.semester == 1 else round(random.uniform(5.2, 9.7), 2),
    )

    # Attendance: the odd semester starts in July (semester 1 later, after CAP admissions)
    total = random.randint(30, 36) if group.semester == 1 else random.randint(48, 58)
    low = random.random() < 0.18
    for subject in subjects:
        rate = random.uniform(0.55, 0.76) if low else random.uniform(0.76, 1.0)
        s.attendance.append(Attendance(subject=subject, total_classes=total, attended_classes=round(total * rate)))

    # Fees: most paid, some partly paid, a few unpaid; due dates spread around today
    due = TODAY + timedelta(days=random.choice([-20, -6, 4, 9, 18, 30]))
    paid = random.choices([sem_fee, sem_fee // 2, 0], weights=[62, 24, 14])[0]
    s.fees.append(Fee(description=f"Semester {group.semester} tuition fee", amount=sem_fee, paid_amount=paid, due_date=due))
    if group.semester in (3, 5) or group.programme.startswith("M"):
        exam_paid = random.random() < 0.85
        s.fees.append(Fee(description=f"University exam fee (Semester {group.semester})", amount=1450,
                          paid_amount=1450 if exam_paid else 0, due_date=TODAY + timedelta(days=12)))
    return s


def main() -> None:
    global TEACHER_HASH
    Base.metadata.create_all(engine)
    upgrade(engine)
    db = SessionLocal()
    ensure_admin(db)  # before --reset, which keeps only admin accounts
    random.seed(2002)  # the year the college was founded
    TEACHER_HASH = hash_password(TEACHER_PASSWORD)  # one hash for all demo teachers: hashing is slow on purpose

    if "--reset" in sys.argv:
        reset(db)

    if not db.scalar(select(Student).limit(1)) and not db.scalar(select(ClassGroup).limit(1)):
        seed_people(db)

    if not db.scalar(select(AutomationRule).limit(1)):
        db.add_all([
            AutomationRule(name="Attendance below 75%", rule_type="low_attendance", threshold=75, target="parent", enabled=False),
            AutomationRule(name="Fee due within 7 days", rule_type="fee_due", threshold=7, target="parent", enabled=False),
        ])
        db.commit()
        print("Added sample automation rules (disabled)")

    if not db.scalar(select(KnowledgeDocument).limit(1)):
        path = Path(__file__).parent / "knowledge_docs" / "college_policies.md"
        doc = KnowledgeDocument(filename=path.name)
        db.add(doc)
        db.flush()
        doc.chunk_count = rag.add_document(doc.id, doc.filename, path.read_text(encoding="utf-8"))
        db.commit()
        print(f"Indexed {path.name} ({doc.chunk_count} chunks)")

    tutor = db.scalar(select(Teacher).where(Teacher.staff_id == "SNDP-T001"))
    if tutor:
        print(f"\nDemo teacher login: SNDP-T001 / {TEACHER_PASSWORD}  ({tutor.name}, tutor of "
              f"{', '.join(c.name for c in tutor.classes)}). Every demo teacher uses the same password.")
    db.close()


if __name__ == "__main__":
    main()
