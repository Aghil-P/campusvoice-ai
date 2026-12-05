"""Load sample students, rules and the sample policy document. Run once: python seed.py"""

import random
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import Attendance, AutomationRule, Fee, KnowledgeDocument, Student
from app.services import rag

SUBJECTS = ["Data Structures", "Operating Systems", "Computer Networks", "DBMS", "Mathematics"]
NAMES = [
    ("Arjun Nair", "Ravi Nair"), ("Fathima Rahman", "Abdul Rahman"), ("Meera Menon", "Suresh Menon"),
    ("Rahul Das", "Prakash Das"), ("Ananya Pillai", "Gopal Pillai"), ("Joel Thomas", "Thomas Varghese"),
    ("Sneha Kurian", "Kurian Joseph"), ("Vishnu Prasad", "Mohan Prasad"),
]


def main():
    Base.metadata.create_all(engine)
    db = SessionLocal()
    random.seed(7)

    if not db.scalar(select(Student).limit(1)):
        for i, (name, parent) in enumerate(NAMES, start=1):
            s = Student(
                roll_no=f"CS21{i:03d}",
                name=name,
                department="Computer Science",
                semester=5,
                email=f"{name.split()[0].lower()}@student.abccollege.edu",
                phone="+910000000000",  # replace with real numbers to test calls
                parent_name=parent,
                parent_phone="+910000000000",
                cgpa=round(random.uniform(6.0, 9.5), 2),
            )
            low = i % 3 == 0  # every third student has low attendance
            for subj in SUBJECTS:
                total = 40
                attended = random.randint(20, 28) if low else random.randint(31, 40)
                s.attendance.append(Attendance(subject=subj, total_classes=total, attended_classes=attended))
            paid = 45000 if i % 2 == 0 else random.choice([0, 20000])
            s.fees.append(
                Fee(description="Semester 5 tuition fee", amount=45000, paid_amount=paid,
                    due_date=date.today() + timedelta(days=random.choice([3, 10, 25])))
            )
            db.add(s)
        db.commit()
        print(f"Added {len(NAMES)} students")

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

    db.close()


if __name__ == "__main__":
    main()
