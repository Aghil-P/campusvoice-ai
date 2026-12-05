PROJECT TITLE: 
CAMPUS VOICE AI – AN INTELLIGENT VOICE-BASED STUDENT AND PARENT COMMUNICATION SYSTEM

1. INTRODUCTION

Educational institutions regularly need to communicate important information to students and parents regarding attendance, pending fees, academic activities, examinations, and other college-related updates. Traditionally, this communication is handled through manual phone calls, messages, emails, or notices, which can be time-consuming and may not ensure that the information reaches the intended person effectively.

CampusVoice AI is an AI-powered web application designed to automate and simplify student and parent communication using Voice AI and Generative AI. The system enables teachers or college staff to initiate outbound voice calls to individual students/parents or to groups of students based on specific criteria such as low attendance or pending fees.

During the call, an AI voice assistant can provide student-specific information retrieved from the college database and respond naturally to questions from students or parents. The system can also use a Retrieval-Augmented Generation (RAG) system to answer general queries related to college policies, attendance rules, academic schedules, notices, and other institutional information.

A teacher dashboard allows staff to manage student information, initiate calls, monitor communication campaigns, and view the status, conversation details, and AI-generated summaries of previous calls.

⸻

1. OBJECTIVE OF THE PROJECT

The main objectives of the project are:

a) To develop an AI-powered voice assistant capable of making outbound calls to students or parents.

b) To provide students and parents with accurate, student-specific information regarding attendance, fees, and other academic details.

c) To allow teachers to initiate voice calls for individual students as well as groups of students.

d) To implement automated call triggering based on predefined conditions such as attendance falling below a specified threshold or approaching fee deadlines.

e) To implement a RAG-based system that enables the voice assistant to answer general questions about college policies, rules, academic schedules, notices, and other institutional information.

f) To develop secure backend APIs that allow the AI voice assistant to retrieve relevant student information from the college database during a conversation.

g) To maintain call history, conversation details, call status, and AI-generated summaries for future reference.

h) To provide a centralized dashboard through which teachers can monitor student information, communication campaigns, and previous call interactions.

⸻

1. TECHNOLOGY AND TOOLS

The project will primarily be developed using Python as the programming language and FastAPI for developing the backend REST APIs and application services.

Vapi will be used as the Voice AI platform for handling outbound phone calls, speech processing, conversational AI, and voice interactions. The voice assistant will be connected to backend tools exposed through secure API endpoints, allowing it to retrieve student-specific information during conversations.

A SQL-based relational database, such as PostgreSQL or MySQL, will be used to store student profiles, attendance records, fee information, communication campaigns, call records, and other relevant data.

A Retrieval-Augmented Generation (RAG) system will be implemented to answer general queries using institutional documents such as college policies, attendance regulations, academic calendars, notices, and frequently asked questions. ChromaDB will be used as the vector database for storing document embeddings and performing similarity-based retrieval. Sentence Transformers or an embedding API can be used to generate embeddings for the documents and queries.

PyMuPDF can be used for extracting text from PDF documents used in the knowledge base.

A web-based teacher dashboard will be developed to allow teachers to manage students, initiate calls, monitor campaigns, and view call history and summaries.

Major Technologies and Tools:

* Programming Language: Python
* Backend Framework: FastAPI
* Voice AI Platform: Vapi
* Database: PostgreSQL / MySQL
* Generative AI / LLM: Google Gemini / OpenAI-compatible LLM
* RAG: Retrieval-Augmented Generation
* Vector Database: ChromaDB
* Embeddings: Sentence Transformers / Embedding API
* Document Processing: PyMuPDF
* Frontend: React / Web-based Dashboard
* API Communication: REST APIs
* Development Environment: VS Code
* Operating System: Windows 10/11 or Linux

⸻

1. SYSTEM WORKING

The system consists of a teacher dashboard, FastAPI backend, SQL database, RAG system, and Voice AI agent.

The teacher can select an individual student or a group of students and initiate an outbound voice campaign. The backend retrieves the required student information from the SQL database and initiates calls through Vapi.

During the conversation, the AI assistant can use backend tools exposed through FastAPI to retrieve relevant information such as:

* Student profile
* Overall attendance
* Subject-wise attendance
* Fee status
* Pending fee amount
* Fee due date
* Academic information

For general college-related questions, the assistant can query the RAG system and provide answers based on verified institutional documents.

For example, a parent may ask:

“What is the minimum attendance required in the college?”

The system can retrieve the relevant attendance policy from the knowledge base and provide an appropriate response through the voice assistant.

After each call, the system stores the call status and relevant conversation details and generates an AI-based summary that can be viewed by the teacher from the dashboard.

The system can also support automated outreach based on predefined rules, such as:

* Attendance below a configured threshold, such as 75%
* Pending fee approaching its due date
* Other configurable student notification conditions

⸻

1. KEY FEATURES

Teacher Dashboard

* View and search students
* View student attendance and fee information
* Initiate individual voice calls
* Select multiple students for bulk calling
* Create and monitor communication campaigns
* View call status
* View call history
* View AI-generated call summaries

AI Voice Assistant

* Makes outbound calls to students/parents
* Communicates naturally using voice
* Retrieves student-specific information through backend tools
* Provides attendance and fee-related information
* Answers general college-related questions using RAG
* Responds to questions based on available student and institutional information

Automated Communication

* Trigger calls based on attendance thresholds
* Trigger calls based on configurable fee-related timelines
* Support individual and group communication campaigns
* Monitor the progress of ongoing campaigns

Call History and Summarization

For every completed call, the system can maintain:

* Call status
* Call duration
* Conversation transcript
* Reason for the call
* AI-generated summary
* Student-wise communication history

Teachers can access the previous communication history of a student from the student profile.

⸻

1. CONCLUSION

CampusVoice AI provides an intelligent and automated approach to communication between educational institutions, students, and parents. By combining Voice AI, Generative AI, RAG, REST APIs, and SQL databases, the system can reduce the manual effort involved in routine student communication while providing information in an interactive and accessible manner.

The project demonstrates a practical application of modern AI technologies in the education sector. It combines conversational AI with real-world student data, institutional knowledge, automated workflows, and communication analytics.

The proposed system can serve as a foundation for future features such as examination notifications, placement announcements, event reminders, academic alerts, and other institutional communication requirements.