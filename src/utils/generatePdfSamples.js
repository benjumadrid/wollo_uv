import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createSimplePdf(title, subtitle, sections) {
  let streamContent = '';
  // Title
  streamContent += 'BT /F2 16 Tf 50 740 Td (' + title + ') Tj ET\n';
  streamContent += 'BT /F1 10 Tf 50 722 Td (' + subtitle + ') Tj ET\n';
  streamContent += '0.02 0.42 0.31 rg 50 710 512 2 re f\n'; // Wollo Forest Emerald divider

  let y = 680;
  for (const sec of sections) {
    streamContent += '0.02 0.42 0.31 rg 50 ' + (y - 2) + ' 8 8 re f\n'; // small bullet
    streamContent += '0 0 0 rg BT /F2 12 Tf 65 ' + y + ' Td (' + sec.heading + ') Tj ET\n';
    y -= 18;
    for (const line of sec.lines) {
      streamContent += '0.15 0.2 0.2 rg BT /F1 9.5 Tf 65 ' + y + ' Td (' + line + ') Tj ET\n';
      y -= 15;
    }
    y -= 10;
  }

  // Footer
  streamContent += '0.7 0.7 0.7 rg 50 50 512 1 re f\n';
  streamContent += '0.4 0.4 0.4 rg BT /F1 8 Tf 50 38 Td (Wollo University - Kombolcha Institute of Technology Academic Vault - Confidential Study Material) Tj ET\n';

  const objects = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj');
  objects.push('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj');
  objects.push('4 0 obj\n<< /Length ' + Buffer.byteLength(streamContent) + ' >>\nstream\n' + streamContent + 'endstream\nendobj');
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj');
  objects.push('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj');

  let body = '%PDF-1.4\n';
  const offsets = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body));
    body += obj + '\n';
  }

  const xrefOffset = Buffer.byteLength(body);
  body += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  for (const offset of offsets) {
    body += String(offset).padStart(10, '0') + ' 00000 n \n';
  }
  body += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF';

  return body;
}

export function generateAllPdfs() {
  const outputDir = path.join(__dirname, '../../public/pdfs');
  fs.mkdirSync(outputDir, { recursive: true });

  // 1. Mobile Midterm
  const mobilePdf = createSimplePdf(
    'WOLLO UNIVERSITY - KOMBOLCHA INSTITUTE OF TECHNOLOGY',
    'Department of Software Engineering | Course: SEng3101 - Mobile Application Development',
    [
      {
        heading: 'Part I: Midterm Exam Questions (2015 E.C. - 30 Marks)',
        lines: [
          'Question 1: Explain React Native component lifecycle hooks (Mount, Update, Unmount).',
          'Question 2: Compare State vs Props with examples in cross-platform development.',
          'Question 3: How does React Native Bridge communicate between JS and Native Android code?',
          'Question 4: Design an offline persistence caching strategy using AsyncStorage.'
        ]
      },
      {
        heading: 'Part II: Model Answers and Grading Scheme',
        lines: [
          'Answer 1: Mount (constructor, render, componentDidMount) -> Update (render, componentDidUpdate).',
          'Answer 2: Props are read-only passed from parent; State is local, mutable via setState or hooks.',
          'Answer 3: Bridge serializes JSON messages asynchronously over batched queue to native modules.',
          'Answer 4: Store serialized user tokens and cache grade records to handle spotty campus Wi-Fi.'
        ]
      },
      {
        heading: 'Course Instructor Note',
        lines: [
          'Exam verified by KIOT Software Engineering Curriculum Committee. Max Score: 30.'
        ]
      }
    ]
  );
  fs.writeFileSync(path.join(outputDir, 'mobile_midterm_2015.pdf'), mobilePdf);

  // 2. DSA Summary
  const dsaPdf = createSimplePdf(
    'WOLLO UNIVERSITY - KOMBOLCHA INSTITUTE OF TECHNOLOGY',
    'Department of Computer Science | Course: CoSc2041 - Data Structures and Algorithms',
    [
      {
        heading: 'Chapter 1: Asymptotic Notations and Algorithm Complexity',
        lines: [
          'Big-O: Upper bound runtime; Big-Omega: Lower bound; Big-Theta: Tight bound.',
          'Common Complexities: O(1) Constant, O(log N) Binary Search, O(N) Linear, O(N log N) MergeSort.',
          'Space Complexity: Auxiliary memory allocated during execution stack frames.'
        ]
      },
      {
        heading: 'Chapter 2-3: Linear Data Structures (Stacks, Queues, Linked Lists)',
        lines: [
          'Stack: LIFO structure implemented via arrays or single linked list with top pointer.',
          'Queue: FIFO structure; Circular queue solves index drifting problem using modulo arithmetic.',
          'Doubly Linked List: O(1) bidirectional traversal with prev and next pointers.'
        ]
      },
      {
        heading: 'Chapter 4-5: Trees, Heaps and Graph Traversals',
        lines: [
          'Binary Search Tree: Left subtree <= Root < Right subtree. Worst case O(N) when skewed.',
          'AVL Trees: Self-balancing BST using Left and Right rotations (Balance Factor in {-1, 0, 1}).',
          'Breadth-First Search (Queue based) vs Depth-First Search (Recursive/Stack based).'
        ]
      }
    ]
  );
  fs.writeFileSync(path.join(outputDir, 'dsa_summary.pdf'), dsaPdf);

  // 3. Database Systems Model Questions
  const dbPdf = createSimplePdf(
    'WOLLO UNIVERSITY - KOMBOLCHA INSTITUTE OF TECHNOLOGY',
    'Department of Computer Science | Course: CoSc2052 - Database Systems',
    [
      {
        heading: 'Final Exam Model Questions & Review Guide (50 Marks)',
        lines: [
          'Problem 1: Draw an Entity Relationship (ER) diagram for Wollo Gibbi Meal Ticketing.',
          'Problem 2: Normalize the Student Enrollment relation from 1NF to 3NF and BCNF.',
          'Problem 3: Write SQL queries demonstrating JOIN, GROUP BY, HAVING, and nested subqueries.',
          'Problem 4: Explain ACID properties and 2-Phase Locking (2PL) protocol in transactions.'
        ]
      },
      {
        heading: 'Key Conceptual Summaries',
        lines: [
          '1NF: Eliminate repeating groups. Atomic column values only.',
          '2NF: 1NF + Remove partial functional dependencies (all non-key attributes fully dependent).',
          '3NF: 2NF + Remove transitive dependencies (non-key attribute depends on another non-key).',
          'ACID: Atomicity (all-or-nothing), Consistency, Isolation (serializable), Durability (persisted).'
        ]
      }
    ]
  );
  fs.writeFileSync(path.join(outputDir, 'db_model_questions.pdf'), dbPdf);

  // 4. OS Lab Manual
  const osPdf = createSimplePdf(
    'WOLLO UNIVERSITY - KOMBOLCHA INSTITUTE OF TECHNOLOGY',
    'Department of Software Engineering | Course: CoSc3071 - Operating Systems',
    [
      {
        heading: 'Lab 1: Linux CLI and Process Management in Ubuntu/Debian',
        lines: [
          'Commands: ps aux, top, kill -9 <PID>, nice, renice, fork() and execvp() in C.',
          'File Permissions: chmod, chown, symbolic links, file descriptors (stdin 0, stdout 1, stderr 2).'
        ]
      },
      {
        heading: 'Lab 2: CPU Scheduling Algorithms Simulation',
        lines: [
          'First-Come First-Served (FCFS) suffering from Convoy Effect.',
          'Shortest Job First (SJF) and Shortest Remaining Time First (SRTF) optimal for waiting time.',
          'Round Robin (RR) with optimal time quantum selection.'
        ]
      },
      {
        heading: 'Lab 3: Synchronization Primitives and Semaphores',
        lines: [
          'POSIX threads (pthread_create, pthread_join) and Mutex locks (pthread_mutex_lock).',
          'Producer-Consumer Problem implementation using counting semaphores (sem_wait, sem_post).'
        ]
      }
    ]
  );
  fs.writeFileSync(path.join(outputDir, 'os_lab_manual.pdf'), osPdf);

  // 5. Information Systems - Systems Analysis & Design Summary
  const insySadPdf = createSimplePdf(
    'WOLLO UNIVERSITY - KOMBOLCHA INSTITUTE OF TECHNOLOGY',
    'Department of Information Systems | Course: InSy2041 - Systems Analysis and Design',
    [
      {
        heading: 'Chapter 1-3: SDLC, Agile & Requirements Engineering',
        lines: [
          'SDLC Phases: Planning, Analysis, Design, Implementation, Maintenance.',
          'Functional vs Non-Functional Requirements (Performance, Security, Usability).',
          'Feasibility Study: Technical, Economic (ROI, Payback Period), Operational.'
        ]
      },
      {
        heading: 'Chapter 4-5: Process & Data Modeling (DFD & UML)',
        lines: [
          'Context Diagram (Level 0 DFD) -> Level 1 DFD decomposition rules.',
          'UML Diagrams: Use Case, Class Diagram, Sequence Diagram, Activity Diagram.',
          'Case Study: Designing KIOT Library & Gibbi Smart Card Workflow.'
        ]
      }
    ]
  );
  fs.writeFileSync(path.join(outputDir, 'insy_sad_summary.pdf'), insySadPdf);

  // 6. Information Systems - IS Security Midterm
  const insySecPdf = createSimplePdf(
    'WOLLO UNIVERSITY - KOMBOLCHA INSTITUTE OF TECHNOLOGY',
    'Department of Information Systems | Course: InSy3061 - Information Systems Security',
    [
      {
        heading: '2016 E.C. Midterm Exam & Model Solutions (30 Marks)',
        lines: [
          'Q1: Explain the CIA Triad (Confidentiality, Integrity, Availability) with campus examples.',
          'Q2: Differentiate Symmetric (AES) vs Asymmetric (RSA) encryption and Digital Signatures.',
          'Q3: How does Salted Password Hashing (bcrypt) protect student accounts from Rainbow Tables?'
        ]
      },
      {
        heading: 'Key Solutions',
        lines: [
          'A1: Confidentiality = PIN/TLS; Integrity = SHA-256 checksums; Availability = Uptime/Backups.',
          'A2: Symmetric uses 1 shared key (fast); Asymmetric uses Public + Private key pair.',
          'A3: Unique random salt per user ensures identical passwords produce different hashes.'
        ]
      }
    ]
  );
  fs.writeFileSync(path.join(outputDir, 'insy_security_midterm.pdf'), insySecPdf);

  console.log('✅ Generated 6 authentic Wollo / KIOT study PDFs in public/pdfs/');
}

// Run if called directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generateAllPdfs();
}
